import '@fontsource/alegreya/400.css';
import '@fontsource/alegreya/700.css';
import '@fontsource/grenze-gotisch/600.css';
import './style.css';
import { Game } from './game/game';
import { pickLayout, pickSeason } from './season';
import { layoutCount } from './world/world';

const season = pickSeason(window.location.search, new Date());
new Game(season, pickLayout(window.location.search, layoutCount(season))).start();
