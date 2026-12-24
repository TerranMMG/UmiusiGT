import './styles/main.css';
import { ArcadeApp } from './ui/arcadeApp.ts';

const mount = document.getElementById('app');
if (mount) {
  new ArcadeApp(mount);
}
