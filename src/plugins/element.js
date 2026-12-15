import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import '../element-theme.css'
import {
  Bottom,
  BottomLeft,
  CircleClose,
  Close,
  Delete,
  DocumentAdd,
  DocumentCopy,
  Download,
  Edit,
  Fold,
  FolderOpened,
  FullScreen,
  House,
  Link,
  Minus,
  Monitor,
  Picture,
  Plus,
  PriceTag,
  Remove,
  Search,
  Setting,
  SortDown,
  SortUp,
  Tickets,
  Top,
  Upload,
} from '@element-plus/icons-vue'

export function installElement(app) {
  app.use(ElementPlus)
  const icons = {
    Bottom, BottomLeft, CircleClose, Close, Delete, DocumentAdd, DocumentCopy, Download, Edit, Fold, FolderOpened, FullScreen, House, Link, Minus, Monitor, Picture, Plus, PriceTag, Remove, Search, Setting, SortDown, SortUp, Tickets, Top, Upload
  }
  for (const [name, icon] of Object.entries(icons)) {
    app.component('Icon' + name, icon)
  }
}
