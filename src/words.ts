import type { Season } from './season';

export interface Words {
  title: string;
  intro: string;
  begin: string;
  rival: string;
  /** What a taken spot holds, as read out by a screen reader. */
  marks: Readonly<Record<'X' | 'O', string>>;
}

export const WORDS: Readonly<Record<Season, Words>> = {
  spring: {
    title: 'Tic-tac-toe in the meadow',
    intro: 'Plant three beds in a row before the rabbit does. You sow tulips, the rabbit sows daisies.',
    begin: 'Go outside',
    rival: 'Rabbit',
    marks: { X: 'tulips', O: 'daisies' },
  },
  summer: {
    title: 'Tic-tac-toe on the high seas',
    intro: 'Claim three islands in a row before the crab does. You mark yours with a red cross, the crab throws lifebuoys.',
    begin: 'Set sail',
    rival: 'Crab',
    marks: { X: 'red cross', O: 'lifebuoy' },
  },
  autumn: {
    title: 'Tic-tac-toe at the harvest',
    intro: 'Fill three plots in a row before the scarecrow does. You bring grapes, the scarecrow brings pumpkins.',
    begin: 'Go outside',
    rival: 'Scarecrow',
    marks: { X: 'grapes', O: 'pumpkins' },
  },
  winter: {
    title: 'Tic-tac-toe in the snow',
    intro: 'Decorate three clearings in a row before the snowman does. You lay candy canes, the snowman lays wreaths.',
    begin: 'Go outside',
    rival: 'Snowman',
    marks: { X: 'candy canes', O: 'wreath' },
  },
};
