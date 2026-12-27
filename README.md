# RascunhosUI

**Aplicativo para programar outros aplicativos com assistência da IA e mais precisão.**

Em vez de explicar um app inteiro só com texto, você desenha o rascunho das telas, descreve cada componente e mostra o fluxo do usuário. O RascunhosUI transforma tudo em um único prompt, pronto para enviar à IA que vai programar.

## O que dá para fazer

- **Desenhar as telas** com botões, campos, menus, tabelas, gráficos e outros componentes.
- **Descrever cada componente**, para a IA saber exatamente o que ele mostra ou faz.
- **Montar o fluxo do usuário**, ligando botões a telas e janelas, com condições como "se o login der certo", e testar a navegação no próprio rascunho.
- **Personalizar o visual** com fontes, paleta de cores, estilo dos componentes, imagens de inspiração e imagens autorais.
- **Dar especificações técnicas**, como linguagem de programação, banco de dados e tecnologias. Você escreve em texto livre, no campo "Instruções técnicas para a IA".
- **Pedir dúvidas e sugestões antes de começar**, para a IA só programar com o escopo esclarecido e a sua aprovação.
- **Exportar tudo em um prompt só**: um `prompt.md` acompanhado das imagens das telas.

Roda no Windows, localmente e sem internet, com interface em português e inglês.

## Como usar

Só quer explicar uma tela? Use **Rascunho rápido**: ele abre direto no editor, sem criar projeto. O último fica guardado, e dá para transformá-lo em projeto depois.

Para um app inteiro:

1. **Projeto novo**: dê um nome, escolha o formato e diga o que o programa faz.
2. **Tela**: arraste componentes da esquerda. Selecione um e **comece a digitar**: o texto vai direto para a descrição dele.
3. **Ao acionar** (painel direito): ir para uma tela, abrir janela, fechar, voltar ou outra ação. Cada uma aceita uma condição.
4. **Estilo**: escreva recomendações gerais para a IA, escolha fontes, cores e o estilo de cada tipo de componente, e junte **inspirações**.
5. **Fluxo** mostra o mapa das telas. **Testar** deixa navegar pelo rascunho.
6. **Montar Prompt** recebe as especificações técnicas, lista o que falta definir e exporta a pasta `export`, com `prompt.md`, uma imagem por tela, as inspirações, as imagens autorais e as fontes importadas em uso.

Antes de exportar, você pode marcar que quer que a IA **tire dúvidas** ou **dê sugestões de melhora**. Com qualquer uma das opções, o prompt manda a IA só começar com o escopo esclarecido e a sua aprovação final.

### Seus projetos

**Carregar projeto** lista os projetos da pasta definida em **Ajustes** (por padrão, `Documentos\RascunhosUI`), com a data da última modificação. Apagar pede confirmação e manda a pasta para a Lixeira do Windows. Para abrir um projeto de outro lugar, como o de `exemplos/loja`, copie a pasta dele para lá.

### Inspirações

Arraste imagens para a seção, cole com Ctrl+V ou salve direto na pasta `inspiracoes` do projeto (.png, .jpg, .webp ou .gif). Descreva o que aproveitar de cada uma e onde. O prompt pede para a IA se inspirar sem copiar. Remover uma imagem a move para `inspiracoes/removidas`, sem apagar.

### Autorais

Imagens **suas**, para a IA usar de verdade no app: ícone, logo, fotos. Funciona como as inspirações, na pasta `autorais` do projeto, e também aceita .svg e .ico. Descreva o uso de cada uma, por exemplo "esta imagem será o ícone do app". O prompt pede para usar os arquivos originais, sem redesenhar.

### Fontes

Em **Ajustes** você importa fontes (.ttf, .otf, .woff, .woff2), escolhe a fonte padrão dos novos projetos e a da interface do RascunhosUI. As importadas ficam no seu computador e são copiadas para a exportação dos projetos que as usam: confira se a licença da fonte permite distribuí-la com o seu app.

### Atalhos

| Atalho | Ação |
|---|---|
| Clique duplo | Editar o texto |
| Ctrl+Z / Ctrl+Y | Desfazer / refazer |
| Ctrl+C, X, V, D | Copiar, recortar, colar, duplicar |
| Ctrl+G / Ctrl+Shift+G | Agrupar / desagrupar |
| Ctrl+] / Ctrl+[ | Trazer para frente / enviar para trás |
| Setas (Shift = passo da grade) | Mover |
| Alt ao arrastar | Mover o painel sem o conteúdo |
| Ctrl ao arrastar | Ignorar o alinhamento |
| Shift+clique, ou arrastar no vazio | Selecionar vários |
| Ctrl+roda do mouse | Zoom |

## Desenvolvimento

Requer Node, Rust e as ferramentas de C++ do Visual Studio.

- `npm install`: instala as dependências
- `npm run app`: abre o app em modo de desenvolvimento
- `npm test` e `cargo test` (em `src-tauri`): testes
- `npm run dist`: gera `src-tauri/target/release/rascunhosui.exe` e o instalador em `bundle/nsis`

## Formato do projeto (para IAs)

Cada projeto é uma pasta com `rascunho.json`. Dá para criar ou editar o arquivo à mão: o app completa o que faltar (ids, nomes, tamanhos). `target` e `startScreenId` aceitam o id ou o slug da tela. Os tipos completos estão em `src/model.ts` e há um exemplo em `exemplos/loja`.

```json
{
  "version": 1, "name": "Loja", "format": "desktop", "startScreenId": "login",
  "screens": [
    { "name": "Login", "description": "Primeira tela", "components": [
      { "type": "button", "x": 480, "y": 480, "w": 320, "h": 48, "text": "Entrar",
        "actions": [{ "kind": "goto", "target": "produtos", "condition": "o login der certo" }] }
    ] },
    { "name": "Produtos" },
    { "kind": "window", "name": "Erro" }
  ]
}
```

O estilo e as inspirações são opcionais (`file` é o nome de um arquivo em `inspiracoes`, ou em `autorais` no caso de `assets`, e `screen` é o id ou slug de uma tela):

```json
{
  "style": {
    "notes": "Sério, poucas cores", "fontTitle": "Georgia", "fontBody": "Verdana",
    "palette": { "background": "#ffffff", "text": "#111111", "primary": "#1f6b45" },
    "components": [{ "target": "button", "radius": "square", "fill": "outline", "shadow": "none", "description": "Borda grossa" }]
  },
  "inspirations": [{ "file": "cards.png", "description": "O espaço entre os cards", "screen": "produtos" }],
  "assets": [{ "file": "logo.png", "description": "Ícone do app" }]
}
```

A ordem em `components` é a ordem de desenho: painéis vêm antes do que está dentro deles.
