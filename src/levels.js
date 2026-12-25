// The six songs' charts. One character is half a beat; bars are split by |. See build.js for what each one means.
//   On foot: 1-4 tacks, c cymbal, p/P gap, u/U step up, q gap and up, n gap and down, d/D step down, h hanging bag,
//   j then b: jump, then ring bells in the air, o/O drum, r a rose for an extra jump.
//   Upside-down walls (flip): x tack, X row, o gap, w wall, c cymbal. Flying: 0-9 gate height, A-I cymbal height.
//   Sliding: / and \ up and down, ^ and v quick zigzags.
const S = String.raw;
export const LEVELS = [
  { id: 'rehearsal', name: 'Dress Rehearsal', grade: 'Easy', bpm: 120, speed: 4.5, song: 'Music box and plucked strings', secs: [
    { mode: 'hop', part: 'intro', chart: '........|........|1.......|1.......|1...1...|1...1...|1...r...|1.1.....' },
    { mode: 'hop', part: 'a', chart: 'u.......|d.......|u...u...|D.......|u...1...|d...1...|u...u...|D.....r.' },
    { mode: 'fly', part: 'b', gap: 5, chart: '........|5.......|6.......|4.......|5...7...|5...3...|5.......|........' },
    { mode: 'hop', part: 'c', chart: '........|p.......|p...1...|1...p...|u...p...|p...d...|r...1...|1.1.....' },
    { mode: 'hop', part: 'a2', chart: '1...1...|u...u...|p...D...|1.1.....|p...1...|1.1.....|1.1.1...|1.......|........|........' },
  ] },
  { id: 'brass', name: 'Brass Tacks', grade: 'Normal', bpm: 126, speed: 4.8, song: 'Low brass and a walking bass', secs: [
    { mode: 'hop', part: 'intro', chart: '........|........|1...1...|1.1.....|1...2...|1.1.....|2...1...|1.1.2...' },
    { mode: 'hop', g: -1, part: 'a', chart: '........|1...1...|p...1...|1.1.....|p...2...|1.1.1...|r...1...|1...p...' },
    { mode: 'hop', part: 'c', chart: '........|o.......|o...1...|u...q...|D...1...|O.......|1...D...|r.2.....' },
    { mode: 'fly', part: 'b', gap: 4.2, chart: '........|5...6...|4...6...|3...5...|7...5...|3...5...|6...4...|5.......' },
    { mode: 'flip', part: 'a', chart: '........|x.......|x.......|x...x...|x...x...|o...o...|x...x...|x...x...' },
    { mode: 'hop', part: 'a2', chart: '........|1.1.....|u...2...|D...p...|2...2...|u.u.....|p...D.r.|1.1.2...|........|........' },
  ] },
  { id: 'waltz', name: 'Midnight Waltz', grade: 'Hard', bpm: 144, meter: 3, speed: 4.6, song: 'A waltz for harp and glass', secs: [
    { mode: 'hop', part: 'intro', chart: '......|......|......|1.....|1.....|1..1..|1.....|1.1...|2.....|1..1..|1.1...|......' },
    { mode: 'slide', part: 'b', ceil: 11, gap: 2, chart: S`......|......|//\//\|\//\\/|/\\//\|//\\\/|\/\//\|/\/\\\ ` },
    { mode: 'hop', part: 'a', chart: '......|jb....|......|1..1..|jb....|1.1...|u.....|u..1..|D.r...|jb....|2..1..|......' },
    { mode: 'hop', g: -1, part: 'c', chart: '......|1.....|1..1..|p.....|1.1...|p..1..|r.1...|1.1...' },
    { mode: 'fly', part: 'b', gap: 3.8, chart: '......|5.....|6.....|4.....|6..4..|2.....|5.....|7..5..|3.....|5..7..|4.....|......' },
    { mode: 'hop', part: 'a2', chart: '......|1..1..|2..1..|p..2..|jb....|1.1.1.|......|u..u..|p..1..|D.r...|jb....|2..2..|1.1.1.|p.....|......|......' },
  ] },
  { id: 'clockwork', name: 'Clockwork', grade: 'Harder', bpm: 132, speed: 5, song: 'Wood blocks, marimba and gears', secs: [
    { mode: 'hop', part: 'intro', chart: '........|1.1.....|2...1.1.|......2.|p.1.....|1.1.1...|2..1..2.|..r.....' },
    { mode: 'flip', part: 'a', chart: '........|x...x...|x.x.....|o...x...|x.x.x.x.|....X...|x..x..x.|x...x...' },
    { mode: 'hop', small: 1, part: 'c', chart: '........|1...1...|11......|1.1.1...|111.....|1..1..1.|1.11....|11.11...' },
    { mode: 'fly', part: 'b', gap: 3.7, chart: '........|5...7...|4...6...|C.......|6.4.6...|3...5...|7.5.3...|5.......' },
    { mode: 'hop', part: 'a', chart: '........|o...jb..|..u...u.|q...q...|D...jb..|..2...1.|o.b.....|1.1.1.r.' },
    { mode: 'flip', part: 'c', chart: '........|x.x.x.x.|x..x..x.|x.......' },
    { mode: 'hop', part: 'a2', chart: '........|2...2...|1.1.2...|p.p.1...|jb....2.|..1.1.1.|u.u.2...|D.r.2...|1.1.1.1.|........|........|........' },
  ] },
  { id: 'strings', name: 'Broken Strings', grade: 'Very hard', bpm: 138, speed: 5.2, song: 'Racing strings and drums', secs: [
    { mode: 'hop', part: 'intro', chart: '........|1.1.1...|2...2.1.|1...3...|1.1.2...|p.P.....|3...1.1.|2.2.....' },
    { mode: 'slide', part: 'b', ceil: 12, gap: 1.6, chart: S`........|//\/\//\|\/\//\/\|//\\/\\/|\//\//\\|/\/\/\/\|\\//\//\|/\\/\\/\ ` },
    { mode: 'hop', g: -1, part: 'a', chart: '........|2...1.1.|P...2...|1.1.1...|u...2...|p...D.r.|1.2.....|3...1...' },
    { mode: 'flip', part: 'c', chart: '........|x.x.x...|x.x.x...|X...x.x.|o.o.x...|x..x..x.|x.x.x.x.|x.......' },
    { mode: 'fly', part: 'b', gap: 3.2, chart: '........|5.6.5...|3...6...|E...3...|5.7.5...|2...5.7.|F...4...|6.......' },
    { mode: 'hop', part: 'a2', chart: '........|jbb...r.|1.1.2...|o.b.....|..3...1.|u.q.q...|2...D...|jb..2.2.|1.1.1.1.|r.3.....|........|........' },
  ] },
  { id: 'encore', name: 'The Last Encore', grade: 'Extreme', bpm: 144, speed: 5.4, song: 'The whole orchestra', secs: [
    { mode: 'hop', part: 'intro', chart: '........|2.1.2...|3...1.1.|2..2..1.|3...3...|p.P.2...|1.1.1.3.|..r.....' },
    { mode: 'hop', small: 1, part: 'c', chart: '........|11.11...|111.1.1.|2...2.1.|1.1.111.|11111...|2.2.1...|1111....' },
    { mode: 'slide', part: 'b', ceil: 12.5, gap: 1.45, chart: S`........|//\/\/\/|/\\/\//\|/\/\\/\/|^^^^\/^^|vvvv/\vv|\\/^/^\/|\/\\/^^\ ` },
    { mode: 'hop', g: -1, part: 'a', chart: '........|3...1.1.|u.u.2...|P.2.D...|jb....2.|..1.3...|2.2.1.1.|..r.....' },
    { mode: 'flip', part: 'c', chart: '........|x.x.x.x.|xx..x.x.|o.o.X...|x.x.xx..|x..x..x.|xx.x.x..|x...x...' },
    { mode: 'fly', part: 'b', gap: 3, chart: '........|5.6.4...|7.5.3.5.|E...C...|G...5.5.|3.5.7.5.|2...6...|4.......' },
    { mode: 'hop', part: 'a2', chart: '........|jbb...1.|3...2.2.|o.b...1.|u.q.q.2.|D.2.3...|P.P.1.1.|jbbb..r.|3...3...|1.1.1.3.|........|........' },
  ] },
];
