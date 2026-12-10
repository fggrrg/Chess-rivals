import { render } from 'preact';
import { App } from './app';
import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.cburnett.css';
import './ui/pieces.css';
import './styles.css';

render(<App />, document.getElementById('app')!);
