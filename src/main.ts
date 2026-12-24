import '@fontsource/alegreya/400.css';
import '@fontsource/alegreya/700.css';
import '@fontsource/almendra/700.css';
import './style.css';
import { chosenTime } from './daylight';
import { Game } from './game/game';
import { chosenSeason, isSouthernZone, pickLayout, seasonOn } from './season';
import { layoutCount } from './world/world';

const { search } = window.location;
const automatic = seasonOn(new Date(), isSouthernZone(Intl.DateTimeFormat().resolvedOptions().timeZone));
const chosen = chosenSeason(search);
const season = chosen ?? automatic;
new Game({
  season,
  automatic,
  isAutomatic: chosen === null,
  layout: pickLayout(search, layoutCount(season)),
  time: chosenTime(search),
}).start();
