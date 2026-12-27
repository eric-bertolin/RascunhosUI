#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use base64::{engine::general_purpose::STANDARD, Engine};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::{Path, PathBuf},
    time::UNIX_EPOCH,
};
use tauri::{AppHandle, Manager};

const PROJECT_FILE: &str = "rascunho.json";
type Res<T> = Result<T, String>;

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

/// Grava em arquivo temporário e renomeia, para nunca deixar um projeto pela metade.
fn write_atomic(path: &Path, data: &[u8]) -> Res<()> {
    let tmp = path.with_extension("tmp");
    fs::write(&tmp, data).map_err(err)?;
    fs::rename(&tmp, path).map_err(err)
}

fn mtime(path: &Path) -> Res<f64> {
    let t = fs::metadata(path).and_then(|m| m.modified()).map_err(err)?;
    Ok(t.duration_since(UNIX_EPOCH).map_err(err)?.as_millis() as f64)
}

/// Só aceita nomes simples: nada de separadores ou "..".
fn safe_name(name: &str) -> bool {
    !name.is_empty() && name.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-' || c == '.') && !name.starts_with('.')
}

/// Nome vindo do usuário (pode ter espaço e acento), mas nunca um caminho.
fn plain_file(name: &str) -> bool {
    !name.is_empty() && !name.starts_with('.') && !name.chars().any(|c| c.is_control() || "<>:\"/\\|?*".contains(c))
}

fn has_ext(name: &str, exts: &[&str]) -> bool {
    Path::new(name).extension().is_some_and(|e| exts.iter().any(|x| e.eq_ignore_ascii_case(x)))
}

const IMAGE_EXTS: &[&str] = &["png", "jpg", "jpeg", "webp", "gif"];
const FONT_EXTS: &[&str] = &["ttf", "otf", "woff", "woff2"];
/// Imagens do autor podem ser vetores ou ícones prontos.
const ASSET_EXTS: &[&str] = &["png", "jpg", "jpeg", "webp", "gif", "svg", "ico"];
const INSPIRATIONS: &str = "inspiracoes";
const ASSETS: &str = "autorais";
const REMOVED: &str = "removidas";

fn list_files(dir: &Path, exts: &[&str]) -> Vec<String> {
    let mut v: Vec<String> = fs::read_dir(dir)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| e.path().is_file())
        .filter_map(|e| e.file_name().into_string().ok())
        .filter(|n| plain_file(n) && has_ext(n, exts))
        .collect();
    v.sort();
    v
}

/// Grava sem sobrescrever: "foto.png" vira "foto (2).png" se já existir.
fn add_file(dir: &Path, name: &str, data: &str, exts: &[&str]) -> Res<String> {
    if !plain_file(name) || !has_ext(name, exts) {
        return Err("FILETYPE".into());
    }
    let bytes = STANDARD.decode(data).map_err(err)?;
    fs::create_dir_all(dir).map_err(err)?;
    let free = free_name(dir, name);
    fs::write(dir.join(&free), bytes).map_err(err)?;
    Ok(free)
}

fn free_name(dir: &Path, name: &str) -> String {
    let p = Path::new(name);
    let stem = p.file_stem().unwrap_or_default().to_string_lossy();
    let ext = p.extension().unwrap_or_default().to_string_lossy();
    let mut out = name.to_string();
    let mut n = 2;
    while dir.join(&out).exists() {
        out = format!("{stem} ({n}).{ext}");
        n += 1;
    }
    out
}

fn read_file(dir: &Path, name: &str) -> Res<String> {
    if !plain_file(name) {
        return Err("FILETYPE".into());
    }
    fs::read(dir.join(name)).map(|b| STANDARD.encode(b)).map_err(err)
}

/// Nome de pasta válido no Windows.
fn folder_name(name: &str) -> String {
    let s: String = name
        .chars()
        .map(|c| if c.is_control() || "<>:\"/\\|?*".contains(c) { '-' } else { c })
        .take(80)
        .collect();
    let s = s.trim().trim_end_matches(['.', ' ']).to_string();
    let stem = s.split('.').next().unwrap_or("").to_ascii_uppercase();
    let reserved = matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        || (stem.len() == 4 && (stem.starts_with("COM") || stem.starts_with("LPT")));
    if s.is_empty() || reserved { format!("Projeto {s}").trim().to_string() } else { s }
}

#[derive(Serialize)]
struct Loaded {
    path: String,
    json: String,
    mtime: f64,
}

#[derive(Deserialize)]
struct Image {
    name: String,
    data: String,
}

fn settings_path(app: &AppHandle) -> Res<PathBuf> {
    let dir = app.path().app_config_dir().map_err(err)?;
    fs::create_dir_all(&dir).map_err(err)?;
    Ok(dir.join("settings.json"))
}

#[tauri::command]
fn load_settings(app: AppHandle) -> Res<Option<String>> {
    let p = settings_path(&app)?;
    if p.exists() { fs::read_to_string(p).map(Some).map_err(err) } else { Ok(None) }
}

#[tauri::command]
fn save_settings(app: AppHandle, json: String) -> Res<()> {
    write_atomic(&settings_path(&app)?, json.as_bytes())
}

#[tauri::command]
fn default_dir(app: AppHandle) -> Res<String> {
    Ok(app.path().document_dir().map_err(err)?.join("RascunhosUI").to_string_lossy().into_owned())
}

/// Pasta do rascunho rápido, dentro da pasta de projetos. Não aparece na lista.
const QUICK: &str = "_rapido";

#[derive(Serialize)]
struct Listed {
    folder: String,
    path: String,
    name: String,
    modified: f64,
}

/// Projetos da pasta fixa, do mais recente para o mais antigo.
#[tauri::command]
fn list_projects(parent: String) -> Res<Vec<Listed>> {
    let parent = PathBuf::from(parent);
    if !parent.exists() {
        return Ok(vec![]);
    }
    let mut out: Vec<Listed> = fs::read_dir(&parent)
        .map_err(err)?
        .flatten()
        .filter_map(|e| {
            let folder = e.file_name().into_string().ok().filter(|n| n != QUICK)?;
            let file = e.path().join(PROJECT_FILE);
            let modified = mtime(&file).ok()?;
            // Arquivo ilegível também entra na lista, com o nome da pasta: sumir com ele seria pior.
            let json: Option<serde_json::Value> = fs::read_to_string(&file).ok().and_then(|s| serde_json::from_str(&s).ok());
            let name = json.as_ref().and_then(|v| v["name"].as_str()).filter(|s| !s.trim().is_empty()).unwrap_or(&folder).to_string();
            Some(Listed { path: e.path().to_string_lossy().into_owned(), folder, name, modified })
        })
        .collect();
    out.sort_by(|a, b| b.modified.total_cmp(&a.modified));
    Ok(out)
}

/// Só aceita uma pasta de projeto que esteja diretamente dentro da pasta fixa.
fn project_dir(parent: &str, folder: &str) -> Res<PathBuf> {
    let dir = PathBuf::from(parent).join(folder);
    if !plain_file(folder) || !dir.join(PROJECT_FILE).is_file() {
        return Err("not a project folder".into());
    }
    Ok(dir)
}

/// Manda para a Lixeira do Windows.
fn recycle(dir: &Path) -> Res<()> {
    use windows_sys::Win32::UI::Shell::{SHFileOperationW, FOF_ALLOWUNDO, FOF_NOCONFIRMATION, FOF_NOERRORUI, FOF_SILENT, FOF_WANTNUKEWARNING, FO_DELETE, SHFILEOPSTRUCTW};
    let full = std::path::absolute(dir).map_err(err)?;
    let from: Vec<u16> = std::os::windows::ffi::OsStrExt::encode_wide(full.as_os_str()).chain([0, 0]).collect();
    // SAFETY: a estrutura aceita zeros; `from` termina em dois nulos e vive até o fim da chamada.
    let (code, aborted) = unsafe {
        let mut op: SHFILEOPSTRUCTW = std::mem::zeroed();
        op.wFunc = FO_DELETE;
        op.pFrom = from.as_ptr();
        op.fFlags = (FOF_ALLOWUNDO | FOF_NOCONFIRMATION | FOF_NOERRORUI | FOF_SILENT | FOF_WANTNUKEWARNING) as u16;
        (SHFileOperationW(&mut op), op.fAnyOperationsAborted != 0)
    };
    if code != 0 || aborted || dir.exists() {
        return Err(format!("SHFileOperation {code}"));
    }
    Ok(())
}

#[tauri::command]
fn delete_project(parent: String, folder: String) -> Res<()> {
    recycle(&project_dir(&parent, &folder)?)
}

/// Começa um rascunho rápido do zero; o anterior, se houver, vai para a Lixeira.
#[tauri::command]
fn start_quick(parent: String, json: String) -> Res<Loaded> {
    let dir = PathBuf::from(&parent).join(QUICK);
    if dir.join(PROJECT_FILE).exists() {
        recycle(&dir)?;
    }
    fs::create_dir_all(&dir).map_err(err)?;
    let file = dir.join(PROJECT_FILE);
    write_atomic(&file, json.as_bytes())?;
    Ok(Loaded { path: dir.to_string_lossy().into_owned(), mtime: mtime(&file)?, json })
}

/// Transforma o rascunho rápido em projeto: renomeia a pasta, com imagens e tudo.
#[tauri::command]
fn promote_quick(path: String, name: String, json: String) -> Res<Loaded> {
    let from = PathBuf::from(path);
    if from.file_name().is_none_or(|n| n != QUICK) || !from.join(PROJECT_FILE).is_file() {
        return Err("not a quick draft".into());
    }
    let parent = from.parent().ok_or("invalid path")?;
    let dir = free_dir(parent, &name);
    fs::rename(&from, &dir).map_err(err)?;
    let file = dir.join(PROJECT_FILE);
    write_atomic(&file, json.as_bytes())?;
    Ok(Loaded { path: dir.to_string_lossy().into_owned(), mtime: mtime(&file)?, json })
}

/// Pasta livre para o nome: "App", "App (2)"...
fn free_dir(parent: &Path, name: &str) -> PathBuf {
    let base = folder_name(name);
    let mut dir = parent.join(&base);
    let mut n = 2;
    while dir.exists() || dir.file_name().is_some_and(|f| f == QUICK) {
        dir = parent.join(format!("{base} ({n})"));
        n += 1;
    }
    dir
}

#[tauri::command]
fn create_project(parent: String, name: String, json: String) -> Res<Loaded> {
    let parent = PathBuf::from(parent);
    fs::create_dir_all(&parent).map_err(err)?;
    let dir = free_dir(&parent, &name);
    fs::create_dir(&dir).map_err(err)?;
    let file = dir.join(PROJECT_FILE);
    write_atomic(&file, json.as_bytes())?;
    Ok(Loaded { path: dir.to_string_lossy().into_owned(), mtime: mtime(&file)?, json })
}

/// Aceita a pasta do projeto ou o próprio rascunho.json.
#[tauri::command]
fn read_project(path: String) -> Res<Loaded> {
    let p = PathBuf::from(path);
    let dir = if p.is_dir() { p } else { p.parent().ok_or("invalid path")?.to_path_buf() };
    let file = dir.join(PROJECT_FILE);
    let json = fs::read_to_string(&file).map_err(err)?;
    Ok(Loaded { path: dir.to_string_lossy().into_owned(), mtime: mtime(&file)?, json })
}

/// Recusa com "CONFLICT" se o arquivo mudou fora do app desde a última leitura.
#[tauri::command]
fn save_project(path: String, json: String, expected: Option<f64>) -> Res<f64> {
    let file = PathBuf::from(path).join(PROJECT_FILE);
    if let (Some(e), Ok(now)) = (expected, mtime(&file)) {
        if e != now {
            return Err("CONFLICT".into());
        }
    }
    write_atomic(&file, json.as_bytes())?;
    mtime(&file)
}

/// Pasta de imagens do projeto e os tipos que ela aceita. Só existem estas duas.
fn images_dir(path: &str, folder: &str) -> Res<(PathBuf, &'static [&'static str])> {
    let exts = match folder {
        INSPIRATIONS => IMAGE_EXTS,
        ASSETS => ASSET_EXTS,
        _ => return Err("invalid folder".into()),
    };
    Ok((PathBuf::from(path).join(folder), exts))
}

/// Lista a pasta. Imagens de `known` que foram para "removidas" voltam (é o que faz o Desfazer funcionar).
#[tauri::command]
fn sync_images(path: String, folder: String, known: Vec<String>) -> Res<Vec<String>> {
    let (dir, exts) = images_dir(&path, &folder)?;
    fs::create_dir_all(&dir).map_err(err)?;
    for n in known.iter().filter(|n| plain_file(n) && !dir.join(n).exists()) {
        let old = dir.join(REMOVED).join(n);
        if old.exists() {
            fs::rename(old, dir.join(n)).map_err(err)?;
        }
    }
    Ok(list_files(&dir, exts))
}

#[tauri::command]
fn add_image(path: String, folder: String, name: String, data: String) -> Res<String> {
    let (dir, exts) = images_dir(&path, &folder)?;
    add_file(&dir, &name, &data, exts)
}

#[tauri::command]
fn read_image(path: String, folder: String, name: String) -> Res<String> {
    read_file(&images_dir(&path, &folder)?.0, &name)
}

/// Não apaga: move para a subpasta "removidas".
#[tauri::command]
fn remove_image(path: String, folder: String, name: String) -> Res<()> {
    let dir = images_dir(&path, &folder)?.0;
    if !plain_file(&name) {
        return Err("FILETYPE".into());
    }
    if !dir.join(&name).exists() {
        return Ok(());
    }
    let bin = dir.join(REMOVED);
    fs::create_dir_all(&bin).map_err(err)?;
    if bin.join(&name).exists() {
        fs::rename(bin.join(&name), bin.join(free_name(&bin, &name))).map_err(err)?;
    }
    fs::rename(dir.join(&name), bin.join(&name)).map_err(err)
}

fn fonts_dir(app: &AppHandle) -> Res<PathBuf> {
    Ok(app.path().app_config_dir().map_err(err)?.join("fonts"))
}

#[tauri::command]
fn list_fonts(app: AppHandle) -> Res<Vec<String>> {
    Ok(list_files(&fonts_dir(&app)?, FONT_EXTS))
}

#[tauri::command]
fn add_font(app: AppHandle, name: String, data: String) -> Res<String> {
    add_file(&fonts_dir(&app)?, &name, &data, FONT_EXTS)
}

#[tauri::command]
fn read_font(app: AppHandle, name: String) -> Res<String> {
    read_file(&fonts_dir(&app)?, &name)
}

#[tauri::command]
fn remove_font(app: AppHandle, name: String) -> Res<()> {
    if !plain_file(&name) || !has_ext(&name, FONT_EXTS) {
        return Err("FILETYPE".into());
    }
    fs::remove_file(fonts_dir(&app)?.join(name)).map_err(err)
}

#[tauri::command]
fn export_project(app: AppHandle, path: String, markdown: String, images: Vec<Image>, inspirations: Vec<String>, assets: Vec<String>, fonts: Vec<String>) -> Res<String> {
    let dir = PathBuf::from(&path).join("export");
    write_export(&dir, &markdown, &images, &[(INSPIRATIONS, images_dir(&path, INSPIRATIONS)?.0, inspirations), (ASSETS, images_dir(&path, ASSETS)?.0, assets), ("fontes", fonts_dir(&app)?, fonts)])?;
    Ok(dir.to_string_lossy().into_owned())
}

/// Caminho relativo que uma exportação nossa pode ter criado: "pasta/arquivo", só nas pastas conhecidas.
fn exported_path(rel: &str) -> Option<PathBuf> {
    let (folder, name) = rel.split_once('/').unwrap_or(("telas", rel));
    (["telas", INSPIRATIONS, ASSETS, "fontes"].contains(&folder) && plain_file(name)).then(|| Path::new(folder).join(name))
}

type Copies = (&'static str, PathBuf, Vec<String>);

fn write_export(dir: &Path, markdown: &str, images: &[Image], copies: &[Copies]) -> Res<()> {
    if images.iter().any(|i| !safe_name(&i.name)) || copies.iter().any(|c| c.2.iter().any(|n| !plain_file(n))) {
        return Err("invalid file name".into());
    }
    let manifest = dir.join("manifest.json");
    fs::create_dir_all(dir.join("telas")).map_err(err)?;
    let mut names: Vec<String> = images.iter().map(|i| format!("telas/{}", i.name)).collect();
    names.extend(copies.iter().flat_map(|c| c.2.iter().map(move |n| format!("{}/{n}", c.0))));
    // Apaga só os arquivos que uma exportação anterior criou e que não fazem mais parte dela.
    let old: Vec<String> = fs::read_to_string(&manifest).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default();
    let keep: Vec<PathBuf> = names.iter().filter_map(|n| exported_path(n)).collect();
    for p in old.iter().filter_map(|n| exported_path(n)).filter(|p| !keep.contains(p)) {
        let _ = fs::remove_file(dir.join(p));
    }
    for i in images {
        fs::write(dir.join("telas").join(&i.name), STANDARD.decode(&i.data).map_err(err)?).map_err(err)?;
    }
    for (folder, from, files) in copies.iter().filter(|c| !c.2.is_empty()) {
        fs::create_dir_all(dir.join(folder)).map_err(err)?;
        for n in files {
            fs::copy(from.join(n), dir.join(folder).join(n)).map_err(|e| format!("{n}: {e}"))?;
        }
    }
    write_atomic(&manifest, serde_json::to_string(&names).map_err(err)?.as_bytes())?;
    write_atomic(&dir.join("prompt.md"), markdown.as_bytes())
}

#[tauri::command]
fn open_folder(path: String) -> Res<()> {
    let p = fs::canonicalize(&path).map_err(err)?;
    if !p.is_dir() {
        return Err("not a folder".into());
    }
    let s = p.to_string_lossy().replace(r"\\?\UNC\", r"\\").replace(r"\\?\", "");
    std::process::Command::new("explorer").arg(s).spawn().map(|_| ()).map_err(err)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            load_settings, save_settings, default_dir, create_project, read_project, save_project, export_project, open_folder,
            list_projects, delete_project, start_quick, promote_quick,
            sync_images, add_image, read_image, remove_image, list_fonts, add_font, read_font, remove_font
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o RascunhosUI");
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("rascunhosui-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn folder_names() {
        assert_eq!(folder_name("Loja: v1/2"), "Loja- v1-2");
        assert_eq!(folder_name("..."), "Projeto");
        assert_eq!(folder_name("con"), "Projeto con");
        assert_eq!(folder_name("Gestão"), "Gestão");
    }

    #[test]
    fn create_save_conflict() {
        let d = temp("save");
        let parent = d.to_string_lossy().into_owned();
        let a = create_project(parent.clone(), "App".into(), "{}".into()).unwrap();
        let b = create_project(parent, "App".into(), "{}".into()).unwrap();
        assert_ne!(a.path, b.path);
        let m = save_project(a.path.clone(), "{\"a\":1}".into(), Some(a.mtime)).unwrap();
        assert_eq!(read_project(a.path.clone()).unwrap().json, "{\"a\":1}");
        assert_eq!(save_project(a.path.clone(), "x".into(), Some(m - 5.0)).unwrap_err(), "CONFLICT");
        assert!(save_project(a.path, "x".into(), None).is_ok());
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn lists_and_promotes() {
        let d = temp("list");
        let parent = d.to_string_lossy().into_owned();
        assert!(list_projects(d.join("nada").to_string_lossy().into_owned()).unwrap().is_empty());
        create_project(parent.clone(), "App".into(), "{\"name\":\"Meu app\"}".into()).unwrap();
        create_project(parent.clone(), "Quebrado".into(), "{".into()).unwrap();
        fs::create_dir(d.join("outra coisa")).unwrap();
        let q = start_quick(parent.clone(), "{}".into()).unwrap();
        let mut names: Vec<String> = list_projects(parent.clone()).unwrap().into_iter().map(|p| p.name).collect();
        names.sort();
        assert_eq!(names, ["Meu app", "Quebrado"]);
        fs::create_dir(d.join("_rapido/autorais")).unwrap();
        let p = promote_quick(q.path.clone(), "App".into(), "{\"name\":\"App\"}".into()).unwrap();
        assert!(p.path.ends_with("App (2)") && Path::new(&p.path).join("autorais").exists() && !Path::new(&q.path).exists());
        assert!(promote_quick(p.path, "x".into(), "{}".into()).is_err());
        // Apagar nunca aceita algo que não seja uma pasta de projeto direta.
        for bad in ["outra coisa", "..", "", ".", "App\\..", "nada"] {
            assert!(delete_project(parent.clone(), bad.into()).is_err(), "{bad}");
        }
        assert_ne!(free_dir(&d, "_rapido").file_name().unwrap(), "_rapido");
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn export_removes_only_own_images() {
        let d = temp("export");
        let img = |n: &str| Image { name: n.into(), data: "AAAA".into() };
        write_export(&d, "a", &[img("a.png"), img("b.png")], &[]).unwrap();
        fs::write(d.join("telas/minha.png"), "x").unwrap();
        write_export(&d, "b", &[img("a.png")], &[]).unwrap();
        assert!(d.join("telas/a.png").exists() && d.join("telas/minha.png").exists());
        assert!(!d.join("telas/b.png").exists());
        assert!(write_export(&d, "b", &[img("../x.png")], &[]).is_err());
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn inspirations_roundtrip() {
        let d = temp("insp");
        let path = d.to_string_lossy().into_owned();
        assert_eq!(add_image(path.clone(), INSPIRATIONS.into(), "Minha foto.png".into(), "AAAA".into()).unwrap(), "Minha foto.png");
        assert_eq!(add_image(path.clone(), INSPIRATIONS.into(), "Minha foto.png".into(), "BBBB".into()).unwrap(), "Minha foto (2).png");
        assert!(add_image(path.clone(), INSPIRATIONS.into(), "..\\x.png".into(), "AAAA".into()).is_err());
        assert!(add_image(path.clone(), INSPIRATIONS.into(), "x.exe".into(), "AAAA".into()).is_err());
        remove_image(path.clone(), INSPIRATIONS.into(), "Minha foto.png".into()).unwrap();
        assert_eq!(sync_images(path.clone(), INSPIRATIONS.into(), vec![]).unwrap(), ["Minha foto (2).png"]);
        assert_eq!(sync_images(path.clone(), INSPIRATIONS.into(), vec!["Minha foto.png".into()]).unwrap().len(), 2);
        assert_eq!(read_image(path.clone(), INSPIRATIONS.into(), "Minha foto.png".into()).unwrap(), "AAAA");
        // Autorais: aceita svg, fica em pasta própria, e nenhuma outra pasta é aceita.
        assert!(add_image(path.clone(), INSPIRATIONS.into(), "logo.svg".into(), "AAAA".into()).is_err());
        add_image(path.clone(), ASSETS.into(), "logo.svg".into(), "AAAA".into()).unwrap();
        assert_eq!(sync_images(path.clone(), ASSETS.into(), vec![]).unwrap(), ["logo.svg"]);
        assert!(add_image(path.clone(), "..".into(), "logo.png".into(), "AAAA".into()).is_err());
        // Exporta as cópias e limpa só o que saiu da lista, inclusive do manifesto antigo.
        let ex = d.join("export");
        let copies = |v: &[&str]| [(INSPIRATIONS, images_dir(&path, INSPIRATIONS).unwrap().0, v.iter().map(|s| s.to_string()).collect())];
        fs::create_dir_all(ex.join("telas")).unwrap();
        fs::write(ex.join("telas/velha.png"), "x").unwrap();
        fs::write(ex.join("manifest.json"), "[\"velha.png\",\"../../inspiracoes/Minha foto.png\"]").unwrap();
        write_export(&ex, "a", &[], &copies(&["Minha foto.png", "Minha foto (2).png"])).unwrap();
        assert!(!ex.join("telas/velha.png").exists());
        write_export(&ex, "a", &[], &copies(&["Minha foto.png"])).unwrap();
        assert!(ex.join("inspiracoes/Minha foto.png").exists() && !ex.join("inspiracoes/Minha foto (2).png").exists());
        assert!(d.join("inspiracoes/Minha foto (2).png").exists());
        fs::remove_dir_all(d).unwrap();
    }
}
