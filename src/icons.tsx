import * as I from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { CompType } from './model';
/** Ícones que podem ser usados nos rascunhos. */
export const ICONS: Record<string, LucideIcon> = {
  star: I.Star, home: I.House, search: I.Search, user: I.User, users: I.Users, settings: I.Settings, menu: I.Menu, plus: I.Plus, close: I.X, check: I.Check,
  trash: I.Trash2, edit: I.Pencil, save: I.Save, bell: I.Bell, heart: I.Heart, mail: I.Mail, calendar: I.Calendar, download: I.Download, upload: I.Upload,
  share: I.Share2, back: I.ArrowLeft, forward: I.ArrowRight, info: I.Info, folder: I.Folder, play: I.Play, filter: I.Funnel, cart: I.ShoppingCart, lock: I.Lock, help: I.CircleQuestionMark, more: I.Ellipsis,
};
export const TYPE_ICONS: Record<CompType, LucideIcon> = {
  panel: I.Square, card: I.PanelTop, tabs: I.AppWindow, divider: I.Minus, title: I.Heading, text: I.Type, image: I.Image, icon: I.Star, button: I.MousePointerClick,
  iconButton: I.CirclePlus, link: I.Link, menu: I.Menu, input: I.TextCursorInput, textarea: I.AlignLeft, search: I.Search, password: I.Lock, number: I.Hash, date: I.Calendar,
  select: I.ChevronDown, checkbox: I.SquareCheck, radio: I.CircleDot, toggle: I.ToggleRight, slider: I.SlidersHorizontal, file: I.Upload, list: I.List, table: I.Table,
  chart: I.ChartColumn, progress: I.Loader, badge: I.Tag, generic: I.Box, note: I.StickyNote,
};
