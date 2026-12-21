/*
  The mazes. Each one is 15 wide and 11 tall.
    #  wall
    .  floor
    S  start
    G  goal
    *  star (to hit in Hit mode)
    O  hole (in Race and Hit; Free Play has no holes)
*/
var LEVELS = [
  {
    name: 'Maze 1',
    rows: [
      '###############',
      '#S....#.......#',
      '###.#.#.#####.#',
      '#*..#...#...#.#',
      '#.#######.#.#.#',
      '#.......#.#*#.#',
      '#######.#.###.#',
      '#*....#.#.....#',
      '#.###.#.#####.#',
      '#...#.....*..G#',
      '###############'
    ]
  },
  {
    name: 'Maze 2',
    rows: [
      '###############',
      '#S....#.....*.#',
      '#.###.#.#####.#',
      '#...#...#.....#',
      '###.#####.#####',
      '#*........O...#',
      '#.##.#######..#',
      '#.##...*...#..#',
      '#.####.###.##.#',
      '#O.....#*....G#',
      '###############'
    ]
  },
  {
    name: 'Maze 3',
    rows: [
      '###############',
      '#S..#....*....#',
      '#.#.#.#######.#',
      '#.#...#.....#.#',
      '#.#####.###.#.#',
      '#....O...O....#',
      '#..O...O...O..#',
      '#.###########.#',
      '#*..#.....*.#.#',
      '###...###.#..G#',
      '###############'
    ]
  }
];

if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;

/*
  More mazes, made by the computer. Each one is bigger than the last.
  The same seed always makes the same maze, so they never change.
*/
(function () {
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function makeMaze(cw, ch, seed, loops, starCount) {
    var rand = rng(seed);
    var w = cw * 2 + 1, h = ch * 2 + 1;
    var g = [];
    for (var y = 0; y < h; y++) { g.push([]); for (var x = 0; x < w; x++) g[y].push('#'); }
    var seen = {};
    var stack = [[0, 0]];
    seen['0,0'] = true;
    g[1][1] = '.';
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (stack.length) {
      var c = stack[stack.length - 1];
      var options = [];
      for (var d = 0; d < 4; d++) {
        var nx = c[0] + dirs[d][0], ny = c[1] + dirs[d][1];
        if (nx >= 0 && ny >= 0 && nx < cw && ny < ch && !seen[nx + ',' + ny]) options.push([nx, ny, d]);
      }
      if (!options.length) { stack.pop(); continue; }
      var o = options[Math.floor(rand() * options.length)];
      g[c[1] * 2 + 1 + dirs[o[2]][1]][c[0] * 2 + 1 + dirs[o[2]][0]] = '.';
      g[o[1] * 2 + 1][o[0] * 2 + 1] = '.';
      seen[o[0] + ',' + o[1]] = true;
      stack.push([o[0], o[1]]);
    }
    // a few loops, so there is more than one way to go
    var tries = 0;
    while (loops > 0 && tries++ < 500) {
      var wx = 1 + Math.floor(rand() * (w - 2)), wy = 1 + Math.floor(rand() * (h - 2));
      if (g[wy][wx] !== '#') continue;
      var horiz = wx % 2 === 0 && wy % 2 === 1 && g[wy][wx - 1] === '.' && g[wy][wx + 1] === '.';
      var vert = wx % 2 === 1 && wy % 2 === 0 && g[wy - 1][wx] === '.' && g[wy + 1][wx] === '.';
      if (horiz || vert) { g[wy][wx] = '.'; loops--; }
    }
    // distances from the start
    var dist = {};
    var q = [[1, 1]];
    dist['1,1'] = 0;
    while (q.length) {
      var p = q.shift();
      for (var k = 0; k < 4; k++) {
        var ax = p[0] + dirs[k][0], ay = p[1] + dirs[k][1];
        if (g[ay][ax] === '.' && dist[ax + ',' + ay] === undefined) {
          dist[ax + ',' + ay] = dist[p[0] + ',' + p[1]] + 1;
          q.push([ax, ay]);
        }
      }
    }
    // goal: in the far corner
    var gx = w - 2, gy = h - 2;
    // stars: dead ends, far apart
    var ends = [];
    for (var yy = 1; yy < h - 1; yy += 2) {
      for (var xx = 1; xx < w - 1; xx += 2) {
        if ((xx === 1 && yy === 1) || (xx === gx && yy === gy)) continue;
        var n = 0;
        for (var m = 0; m < 4; m++) if (g[yy + dirs[m][1]][xx + dirs[m][0]] === '.') n++;
        if (n === 1) ends.push([xx, yy]);
      }
    }
    for (var i = ends.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var tmp = ends[i]; ends[i] = ends[j]; ends[j] = tmp; }
    var stars = [];
    for (var e = 0; e < ends.length && stars.length < starCount; e++) {
      var ok = true;
      for (var s = 0; s < stars.length; s++) {
        if (Math.abs(stars[s][0] - ends[e][0]) + Math.abs(stars[s][1] - ends[e][1]) < 5) ok = false;
      }
      if (ok) stars.push(ends[e]);
    }
    // not enough dead ends? use other spots, still spread out
    var cells = [];
    for (var y2 = 1; y2 < h - 1; y2 += 2) for (var x2 = 1; x2 < w - 1; x2 += 2) {
      if ((x2 === 1 && y2 === 1) || (x2 === gx && y2 === gy) || x2 + y2 < 6) continue;
      cells.push([x2, y2]);
    }
    for (var i2 = cells.length - 1; i2 > 0; i2--) { var j2 = Math.floor(rand() * (i2 + 1)); var t2 = cells[i2]; cells[i2] = cells[j2]; cells[j2] = t2; }
    var pool = ends.concat(cells);
    for (var minGap = 4; minGap >= 2 && stars.length < starCount; minGap--) {
      for (var e2 = 0; e2 < pool.length && stars.length < starCount; e2++) {
        var ok2 = true;
        for (var s2 = 0; s2 < stars.length; s2++) {
          if (Math.abs(stars[s2][0] - pool[e2][0]) + Math.abs(stars[s2][1] - pool[e2][1]) < minGap) ok2 = false;
        }
        if (ok2) stars.push(pool[e2]);
      }
    }
    for (var t = 0; t < stars.length; t++) g[stars[t][1]][stars[t][0]] = '*';
    g[1][1] = 'S';
    g[gy][gx] = 'G';
    return g.map(function (r) { return r.join(''); });
  }

  var more = [
    [8, 5, 41, 3, 4],
    [9, 6, 77, 4, 5],
    [10, 6, 123, 4, 5],
    [10, 7, 2026, 5, 6],
    [11, 7, 1221, 6, 6]
  ];
  for (var i = 0; i < more.length; i++) {
    var c = more[i];
    LEVELS.push({ name: 'Maze ' + (LEVELS.length + 1), rows: makeMaze(c[0], c[1], c[2], c[3], c[4]) });
  }
})();
