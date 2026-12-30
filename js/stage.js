// The renderer. Four steps per frame, all small and then scaled up for a cheap-camcorder look:
//   1. the models upside down, as the water will see them, into a picture of their own
//   2. the canal: a ray-marched shader; its water bends that picture with the same waves as the walls,
//      and it also remembers how far away every pixel is
//   3. solid models inside it: lit by the same lamps, hidden by the same walls
//   4. the tape: noise, scanlines, tearing
// In the finale the canal gets two blind corners, and a different place behind the second.
window.LR = window.LR || {};

(() => {
  const NO_GATE = 1e6;
  const ENDINGS = { none: 0, pool: 1, river: 2, hell: 3, cosmic: 4 };
  const lerp = (a, b, k) => a + (b - a) * k;

  // Shared by the canal and the models, so that both live in the same light.
  const COMMON = `
precision highp float;
uniform vec2 res;
uniform vec3 ro, glowPos, glowCol;
uniform float time, dread, gate, ending, power;
uniform vec3 mouth; // the slide: where its opening is in the wall...
uniform float mouthR, mouthX; // ...its radius (0: there is none) and how far it leans sideways
uniform float kink; // one more bend, 15 m behind the gate: metres sideways for every metre ahead; 0: there is none

const float HALF_W = 2.3;
const float CEIL = 3.3;
const float BAY = 6.0;

bool isPool(){ return ending > .5 && ending < 1.5; }
bool isHell(){ return ending > 2.5 && ending < 3.5; }
bool isCosmic(){ return ending > 3.5; }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// The blind passage: from 19 m to 6 m before the gate the canal runs off sideways, 2.1 m for every metre ahead.
// The same formulas are in Stage.shift and Stage.slant.
float ramp(float u){ float t = clamp(u / 3., 0., 1.); return 3. * t * t * t * (1. - .5 * t) + max(0., u - 3.); }
float shift(float z){ float u = z - gate + 19.; return u < 0. ? 0. : 2.1 * (ramp(u) - ramp(u - 10.)) + kink * ramp(u - 34.); }
float slant(float z){ float u = z - gate + 19.; return 2.1 * (smoothstep(0., 3., u) - smoothstep(10., 13., u)) + kink * smoothstep(34., 37., u); }
float bend(float z){
  return 2.6 * sin(z * .11) + 1.5 * sin(z * .057 + 1.) + shift(z);
}
// Metres from the middle of the canal, and metres along it.
vec2 chart(vec3 p){
  float s = slant(p.z), l = sqrt(1. + s * s), x = p.x - bend(p.z);
  return vec2(x / l, p.z + .631 * shift(p.z) + x * s / l);
}
// The nearest lamp: metres from its edge, inside it > 0. A stiff box hung along the current, however the canal turns.
float lampEdge(vec2 p){
  float z = (floor(p.y / BAY) + .5) * BAY;
  vec2 dir = normalize(vec2(.286 * cos(z * .11) + .0855 * cos(z * .057 + 1.) + slant(z), 1.));
  p -= vec2(bend(z), z);
  return min(1.2 - abs(dot(p, dir)), .55 - abs(p.x * dir.y - p.y * dir.x));
}
// The middle of the slide at depth z: along our line of sight at first, then down.
vec2 pipeAt(float z){
  float s = max(0., z - mouth.z), d = max(0., s - .7);
  return mouth.xy + vec2(mouthX * s * s / (s + .8), -.42 * d * d);
}
bool inPipe(vec3 p){
  return mouthR > 0. && p.z > mouth.z + .06 && p.z < mouth.z + 3.7 && length(p.xy - pipeAt(p.z)) < mouthR * 1.12;
}
// 0 before the corner, 1 behind it
float beyond(float z){ return ending > .5 ? smoothstep(gate - .5, gate + 1.5, z) : 0.; }
float gloom(float z){ return mix(dread, isPool() ? 0. : isCosmic() ? .25 : 1., beyond(z)); }
float ambient(){ return .07 + .93 * power; }

float lampPower(float z){
  float d = gloom(z);
  float bay = floor(z / BAY);
  float dead = step(hash(vec2(bay, 3.)), d * .55);
  float flicker = 1. - d * .5 * step(.93, hash(vec2(bay, floor(time * 9.))));
  return mix(1., .12, dead) * flicker * (1. - .6 * beyond(z)) * power;
}
// one extra light, carried by whatever has been encountered
vec3 glowAt(vec3 p, vec3 n){
  vec3 v = glowPos - p;
  float d2 = dot(v, v);
  return glowCol * (.12 + .88 * max(0., dot(n, v / sqrt(d2 + .001)))) / (1. + d2 * .8);
}
vec3 fog(vec3 col, float dist, float z){
  float k = beyond(z);
  vec3 far = mix(vec3(.18, .36, .36), vec3(.012, .017, .010), smoothstep(0., .8, dread));
  float density = mix(.045, .085, dread);
  if (isPool()){ far = mix(far, vec3(.86, .97, 1.), k); density = mix(density, .016, k); }
  else if (isHell()){ far = mix(far, vec3(.17, .026, .010), k); density = mix(density, .022, k); }
  else if (isCosmic()){ far = mix(far, vec3(.008, .012, .03), k); density = mix(density, .008, k); }
  else { far *= 1. - k; density = mix(density, kink != 0. ? .055 : .10, k); }
  return mix(far * ambient(), col, exp(-dist * density));
}
// Hell: burning water along both sides, and a wall of fire at the far end. What a ray gathers on its way, as far as far.
float tongues(vec3 p, float tall){
  float y = p.y - time * 2.3;
  float n = .5 + .25 * sin(p.x * 2.3 + sin(y * 1.9 + p.z * 1.3) * 1.3) + .25 * sin(p.z * 2.7 + p.x * 1.1 + sin(y * 2.6 - p.x) * 1.2);
  n = n * .72 + .28 * (.5 + .5 * sin(p.x * 6.1 + y * 3.7 + sin(p.z * 5. + y * 4.4)));
  float reach = tall * (.55 + .45 * sin(p.x * .9 + p.z * .7 + time * .8) * sin(p.z * .53 - time * .5));
  return smoothstep(.0, .55, n - p.y / reach * .8);
}
vec3 burn(float d){ return mix(vec3(1.5, .20, .02), vec3(2.7, 1.35, .38), d * d) * d; }
vec3 fire(vec3 o, vec3 rd, float far, float grain){
  vec3 sum = vec3(0.);
  float a = max(.6, rd.z > .01 ? (gate + 1.2 - o.z) / rd.z : gate + 1.2 > o.z ? 1e5 : .6);
  float b = min(far, 30.);
  if (rd.y > 0.) b = min(b, (2.1 - o.y) / rd.y);
  if (a < b){
    float h = (b - a) / 20.;
    for (int i = 0; i < 20; i++){
      vec3 p = o + rd * (a + h * (float(i) + grain));
      float z = p.z - gate;
      p.x -= bend(p.z);
      float ax = abs(p.x);
      float band = smoothstep(3.7, 4.7, ax) * smoothstep(9., 8.2, ax) * smoothstep(1.2, 3., z) * smoothstep(25., 23., z);
      if (band > .01) sum += burn(tongues(p, 1.7) * band) * h * .42;
    }
  }
  if (rd.z > .05) for (int i = 0; i < 3; i++){ // behind the great duck, from wall to wall
    float k = float(i), t = (gate + 24.9 + k * .4 - o.z) / rd.z;
    if (t < far && t > 0.){
      vec3 p = o + rd * t;
      p.x -= bend(p.z);
      vec2 q = vec2(p.x * .75 + k * 2.7, p.y * .55 - time * 1.9 - k * 1.3);
      q.x += .45 * sin(q.y * 1.7 + k) + .2 * sin(q.y * 4.1 + q.x * 2.);
      float n = .5 + .28 * sin(q.x * 2.1) * sin(q.y * 1.1 + q.x) + .22 * sin(q.x * 4.7 + sin(q.y * 2.3) * 1.4);
      float reach = 7.5 + 1.8 * sin(p.x * .8 + time * .7 + k * 2.) + 1.2 * sin(p.x * 1.9 - time * 1.1);
      sum += burn(smoothstep(.0, .6, n + .25 - p.y / reach)) * .4;
    }
  }
  return sum;
}
vec3 halo(vec3 rd, float t){
  vec3 v = glowPos - ro;
  vec3 h = v - rd * clamp(dot(v, rd), 0., t);
  return glowCol * .006 / (.12 + dot(h, h));
}
vec3 expose(vec3 c){ return c / (1. + c * .33) * 1.42; }
`;

  const CANAL = COMMON + `
uniform vec3 cf, cr, cu;
uniform float lens;
uniform sampler2D mirrored; // the models upside down, at half brightness; alpha: is there anything

// Distance to the nearest surface, from inside: a channel plus arched alcoves,
// and behind the corner possibly a great pillared hall.
float room(vec3 p){
  vec3 world = p;
  float s = slant(p.z);
  p.x = (p.x - bend(p.z)) / sqrt(1. + s * s);
  float ax = abs(p.x);
  float mz = abs(mod(p.z, BAY) - BAY * .5);
  float inside = min(HALF_W - ax, CEIL - p.y);
  float arch = p.y > 1.2 ? 1.6 - length(vec2(mz, p.y - 1.2)) : 1.6 - mz;
  float alcove = min(min(HALF_W + 3. - ax, arch), max(gate - 19. - p.z, p.z - gate - 1.));
  if (kink != 0.) alcove = min(alcove, gate + 11. - p.z);
  inside = max(inside, alcove);
  if (isHell()){
    // a flooded nave, and at the end of it a round opening: a throat, ribbed, slowly swallowing
    float z = p.z - gate;
    float nave = min(min(9. - ax, 11. - p.y), min(z, 26. - z));
    nave = min(nave, length(vec2(ax - 5.2, mod(z, 6.) - 3.)) - .5 - .5 * smoothstep(7., 11., p.y));
    float r = 5.2 - .035 * z - .8 * pow(.5 + .5 * sin(z * 1.35), 4.) + .24 * sin(z * .5 + time * 1.1) + .07 * sin(p.x * 3.1) * sin(p.y * 3.7 + z);
    float throat = min((r - length(vec2(p.x, p.y - 2.2))) * .62, z - 24.);
    inside = max(min(inside, gate + 1. - p.z), max(nave, throat));
  }
  if (isPool()){
    float hall = min(min(9. - ax, 7.5 - p.y), min(p.z - gate, gate + 30. - p.z));
    hall = min(hall, length(vec2(ax - 5.2, mod(p.z - gate, 6.) - 3.)) - .5);
    inside = max(min(inside, gate + 1. - p.z), hall);
  }
  if (isCosmic()) inside = max(inside, p.z - gate); // the building simply stops
  if (mouthR > 0.){
    float s = p.z - mouth.z;
    if (s > -.3 && s < 3.8){
      float rib = .035 * pow(.5 + .5 * cos(s * 12.), 8.) * step(.12, s);
      inside = max(inside, min(min(mouthR - rib - length(world.xy - pipeAt(p.z)), s + .25), 3.7 - s) / (1. + .4 * max(0., s)));
    }
  }
  return inside;
}
vec3 normalAt(vec3 p){
  vec2 e = vec2(.01, 0.);
  return normalize(vec3(room(p + e.xyy) - room(p - e.xyy), room(p + e.yxy) - room(p - e.yxy), room(p + e.yyx) - room(p - e.yyx)));
}
float march(vec3 o, vec3 rd, float far, int quality){
  float t = .02;
  float pace = ending > .5 ? .6 : .72;
  for (int i = 0; i < 100; i++){
    if (quality == 0 && i > 45) break;
    float d = room(o + rd * t);
    if (d < .004 * (1. + t * .3) || t > far) break;
    t += d * pace;
  }
  return t;
}
float tiles(vec2 uv, float dist){
  vec2 g = abs(fract(uv / .34) - .5);
  float w = .03 + dist * .004;
  return smoothstep(.5 - w - .02, .5 - w + .02, max(g.x, g.y)) * exp(-dist * .09);
}

// Open space: stars, dust, and one very large neighbour. The ceiling is gone; its lamps are not.
vec3 space(vec3 rd){
  float band = exp(-pow(dot(rd, normalize(vec3(.35, .8, -.45))) * 2.4, 2.));
  float n = .5 + .5 * sin(rd.x * 5. + sin(rd.y * 7. + rd.z * 3.) * 1.5) * sin(rd.y * 6. + sin(rd.z * 8.) * 1.2);
  float m = .5 + .5 * sin(rd.x * 17. + n * 6.) * sin(rd.y * 19. - rd.z * 13.);
  vec3 col = vec3(.006, .009, .022) + band * n * (vec3(.10, .10, .24) + vec3(.22, .08, .15) * m) + vec3(.01, .05, .06) * n * n;
  for (int i = 0; i < 2; i++){
    vec3 g = rd * (i == 0 ? 34. : 71.);
    vec3 id = floor(g), f = fract(g) - .5;
    float h = hash(id.xy + id.z * 17.31);
    float s = step(.90 - band * .08, h) * smoothstep(.34, .0, length(f));
    col += s * mix(vec3(.65, .8, 1.2), vec3(1.2, .95, .7), fract(h * 57.)) * (.5 + 1.4 * fract(h * 91.)) * (.8 + .2 * sin(time * 2. + h * 400.));
  }
  vec3 pd = normalize(vec3(-.46, .30, 1.));
  float c = dot(rd, pd);
  vec3 v = (rd - pd * c) / .31;
  float l = length(v);
  if (c > 0. && l < 1.){
    vec3 nn = v - pd * sqrt(1. - l * l);
    float lit = max(0., dot(nn, normalize(vec3(.85, .30, -.12))));
    float bands = .7 + .3 * sin(nn.y * 17. + sin(nn.x * 4. + nn.y * 9.) * .8);
    col = vec3(.50, .56, .62) * bands * lit * 1.3 + vec3(.10, .22, .42) * pow(l, 9.) * (.15 + lit);
  } else if (c > 0.) col += vec3(.10, .20, .38) * exp(-(l - 1.) * 9.) * max(0., .4 + dot(v / l, vec3(.8, .3, 0.)));
  if (rd.y > .01){
    float tl = (CEIL - ro.y) / rd.y;
    vec3 p = ro + rd * tl;
    float lz = mod(p.z, BAY) - BAY * .5;
    if (p.z > gate + 1. && tl < 70. && abs(p.x - bend(p.z)) < .55 && abs(lz) < 1.2) col = mix(col, vec3(1.25, 1.22, 1.05) * power, exp(-tl * .035));
  }
  return col;
}

// The walls of hell: a relief of huge faces pushing out from behind the tiles. Height at uv, in metres or so.
float faces(vec2 uv){
  vec2 cell = vec2(3.4, 4.4);
  vec2 id = floor(uv / cell);
  float h1 = hash(id + 3.7), h2 = hash(id * 1.7 + 9.1);
  vec2 p = (fract(uv / cell) * 2. - 1.) * vec2(1.02, 1.1);
  float a = (h1 - .5) * .7 + .06 * sin(time * .5 + h2 * 20.);
  p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
  float ax = abs(p.x), open = .5 + .5 * sin(time * (.5 + h2 * .5) + h1 * 30.);
  float h = .75 * smoothstep(1.02, .3, length(p * vec2(1.3, .98)));
  h += .26 * smoothstep(.2, .0, length(vec2(ax - .3, (p.y - .46 - .25 * (ax - .3)) * 2.4)));       // brows
  h += .42 * smoothstep(.17, .0, ax - .05 * smoothstep(.3, -.1, p.y)) * smoothstep(-.2, -.08, p.y) * smoothstep(.45, .05, p.y); // nose
  h += .2 * smoothstep(.24, .0, length(vec2(ax - .45, p.y + .02)));                                  // cheekbones
  h -= 1.05 * smoothstep(.23, .08, length(vec2(ax - .3, (p.y - .23) * 1.25)));                       // sockets
  float mouth = length(vec2(p.x * 1.5, (p.y + .52) / (.55 + .6 * open)));
  h += .18 * smoothstep(.16, .0, abs(mouth - .36));                                                   // lips, stretched
  h -= 1.15 * smoothstep(.33, .16, mouth);
  return h;
}
vec3 shadeHall(vec3 p, vec3 q, vec3 n, float dist){
  vec3 an = abs(n);
  float endWall = step(gate + 29.7, p.z);
  if (isPool()){
    vec3 sky = mix(vec3(1.25, 1.30, 1.28), vec3(.62, .88, 1.10), clamp(q.y / 9., 0., 1.));
    vec2 g = abs(fract((an.y > .6 ? q.xz : q.xy) / 2.) - .5);
    float frame = step(.46, max(g.x, g.y));
    if (an.y > .6 || (endWall > .5 && q.y > .9)) return mix(sky * 1.25, vec3(.75, .80, .80), frame);
    vec3 col = vec3(.95, .97, .95) * (1. - .3 * tiles(an.x > an.z ? q.zy : q.xy, dist));
    float trim = step(q.y, .68) * step(.34, q.y);
    return mix(col, vec3(.20, .55, .78), trim * .8) * (.80 + .30 * max(0., dot(n, normalize(vec3(.3, .5, -.6)))));
  }
  // hell: scorched tiles, and the only light comes from deep inside the opening
  float z = p.z - gate;
  float breath = .82 + .18 * sin(time * 1.1);
  if (z > 25.8 && length(vec2(q.x, q.y - 2.2)) < 6.){
    float depth = z - 25.8;
    vec3 fire = mix(vec3(1.5, .26, .04), vec3(2.6, 1.15, .34), smoothstep(4., 26., depth));
    float swallow = .55 + .45 * sin(z * .5 + time * 1.1);
    float grain = .8 + .2 * sin(q.x * 9. + sin(q.y * 7.) * 2.) * sin(z * 6.);
    vec3 flesh = vec3(.20, .035, .022) * (.35 + .5 * max(0., n.y)) * grain;
    return flesh + fire * grain * ((1.5 * max(0., n.z) + 1.1 * pow(1. - abs(n.z), 2.) * (.35 + .65 * smoothstep(0., 14., depth))) * swallow + .04 + .7 * smoothstep(8., 32., depth)) * breath;
  }
  vec2 uv = an.y > .6 ? q.xz : (an.x > an.z ? q.zy : q.xy);
  float pit = 1.;
  if (an.x > .8 && abs(q.x) > 8.6){
    float h = faces(uv);
    vec2 g = vec2(faces(uv + vec2(.05, 0.)) - h, faces(uv + vec2(0., .05)) - h) / .05;
    n = normalize(n - vec3(0., g.y, g.x) * .8);
    uv += g * .17; // the tiles are dragged along
    pit = smoothstep(-.62, .12, h) * (.62 + .75 * smoothstep(.1, 1., h));
  }
  vec3 col = vec3(.42, .24, .18) * (.45 + .75 * hash(floor(uv / .34))) * (1. - .7 * tiles(uv, dist)) * pit;
  vec3 toFire = vec3(0., 2.4, 29.) - vec3(q.x, q.y, z);
  float fd = length(toFire);
  col *= vec3(1.9, .46, .10) * (max(0., dot(n, toFire / fd)) * 30. / (10. + fd * fd * .10) + .10) * breath;
  return col + vec3(.30, .045, .012) * exp(-q.y * 1.6) * .35 * pit;
}
// Yellow plastic, wet along the bottom, with daylight only from the opening.
vec3 shadePipe(vec3 p, vec3 n){
  float s = p.z - mouth.z;
  vec2 r = p.xy - pipeAt(p.z);
  float a = atan(r.x, -r.y); // 0 at the bottom
  float day = exp(-s * 1.05) * ambient();
  float ring = 1. - .45 * pow(.5 + .5 * cos(s * 12.), 8.);
  vec3 col = vec3(.86, .60, .075) * ring * (day * (.55 + .55 * max(0., dot(n, normalize(vec3(-mouthX, .5, -.8))))) + glowAt(p, n) * exp(-s * .7) * .8);
  float film = smoothstep(.75, .4, abs(a + .08 * sin(s * 5. - time * 3.)));
  float gleam = pow(.5 + .5 * sin(a * 13. + sin(s * 4. - time * 5.) * 1.4), 3.) * (.55 + .45 * sin(s * 8. - time * 9.));
  return mix(col, col * vec3(.55, 1., 1.6) + vec3(.02, .05, .05) * day, film * .7) + vec3(.55, .75, .7) * film * gleam * day * .6;
}
vec3 shadeWall(vec3 p, float dist){
  vec3 n = normalAt(p);
  if (inPipe(p)) return shadePipe(p, n);
  vec2 on = chart(p);
  vec3 q = vec3(on.x, p.yz);
  if ((isPool() || isHell()) && p.z > gate + .02) return shadeHall(p, q, n, dist);
  float d = gloom(p.z);
  vec3 an = abs(n);
  vec2 uv = an.y > .6 ? on : (an.x > an.z || slant(p.z) > .3 ? vec2(on.y, q.y) : q.xy);
  float lampZ = mod(q.z, BAY) - BAY * .5;
  float lamp = lampPower(q.z);
  float tube = an.y > .6 && q.y > CEIL - .1 ? smoothstep(-.012, .012, lampEdge(p.xz) / (1. + dist * .3)) : 0.;
  vec3 shine = vec3(1.25, 1.22, 1.05) * (lamp + .06);
  if (tube > .99) return shine;

  vec3 toLamp = vec3(-q.x, CEIL - .1 - q.y, -lampZ);
  float ld = length(toLamp);
  float light = mix(.42, .22, d) * ambient() + mix(1.9, 1.4, d) * lamp * max(.12, dot(n, toLamp / ld)) / (1. + ld * ld * .16);
  light *= 1. - .45 * smoothstep(HALF_W, HALF_W + 2.2, abs(q.x)); // the alcoves are dimmer towards the back

  vec3 col = mix(vec3(.84, .92, .89), vec3(.78, .76, .50), d * .75) * (.94 + .08 * hash(floor(uv / .34)));
  float trim = step(q.y, .68) * step(.34, q.y) * step(an.y, .6);
  col = mix(col, mix(vec3(.12, .42, .62), vec3(.34, .10, .09), d), trim * .85);
  col *= 1. - .5 * tiles(uv, dist);
  col *= 1. - d * .5 * smoothstep(.3, 1., hash(floor(uv * 1.3)) * smoothstep(.5, 3.4, q.y)); // grime
  float c = sin(uv.x * 5. + time * 1.3 + sin(uv.y * 7. + time)) * sin(uv.y * 6. - time * 1.1);
  col += vec3(.10, .16, .16) * smoothstep(.35, 1., c) * smoothstep(2.2, 0., q.y);
  vec3 lit = col * (light + glowAt(p, n));
  float spill = smoothstep(gate - 2.5, gate + .3, p.z); // light from round the corner: no sooner than the place itself can be seen
  if (isPool()) lit += col * vec3(.75, .90, .95) * spill;
  if (isHell()) lit += col * vec3(1.1, .22, .05) * spill;
  if (isCosmic()) lit += col * vec3(.10, .20, .42) * spill;
  return mix(lit, shine, tube);
}

// What a reflected ray sees of the models, roughly s metres after leaving the water.
vec4 modelsIn(vec3 p, vec3 rd, vec3 rr, float s){
  vec3 v = p + mix(rd, vec3(rr.x, -rr.y, rr.z), .28) * s - ro; // calmer than the walls, or nothing would be recognisable
  vec2 at = vec2(dot(v, cr) * res.y / res.x, dot(v, cu)) * lens / max(.1, dot(v, cf));
  vec4 m = texture2D(mirrored, at * .5 + .5);
  return vec4(m.rgb * 2. / max(m.a, .01), m.a);
}
vec3 shadeWater(vec3 p, vec3 rd, float tw){
  float k = beyond(p.z);
  float d = gloom(p.z);
  vec2 w = p.xz * 2.2;
  float e = .11 * exp(-tw * .06);
  vec3 n = normalize(vec3(
    e * (sin(w.x * 1.7 + time * 1.4) + sin(w.y * 1.3 - w.x + time) + .5 * sin(w.x * 4.1 + w.y * 3. - time * 2.)), 1.,
    e * (cos(w.y * 1.5 + time * 1.2) + sin(w.x * 1.1 + w.y * .8 - time) + .5 * sin(w.y * 4.7 - time * 2.3))));
  vec3 rr = reflect(rd, n); rr.y = abs(rr.y);
  if (isCosmic() && k > .5){ // a ribbon of water with nothing under it
    float edge = HALF_W - abs(p.x - bend(p.z));
    float shine = .22 + .78 * pow(1. - max(0., dot(-rd, n)), 3.);
    float web = pow(.5 + .5 * sin(p.x * 4. + sin(p.z * 3. + time) * 1.6 + time), 8.);
    vec4 seen = modelsIn(p, rd, rr, 1.5);
    vec3 col = space(rd) * .45 + vec3(.012, .07, .10) + vec3(.03, .10, .12) * web + mix(space(rr), seen.rgb, seen.a) * shine;
    return col + vec3(.22, .52, .62) * (smoothstep(.16, 0., edge) + .25 * smoothstep(.7, 0., edge));
  }
  float rt = march(p + vec3(0., .02, 0.), rr, 30., 0);
  vec3 hit = p + rr * rt;
  vec3 refl = fog(shadeWall(hit, tw + rt), tw + rt, hit.z);
  vec4 seen = modelsIn(p, rd, rr, min(rt * .6, 2.));
  refl = mix(refl, seen.rgb, seen.a);

  vec3 rf = refract(rd, n, .75); // floor tiles seen through the water
  vec3 b = p + rf * (1.1 / max(.15, -rf.y));
  float lz = mod(b.z, BAY) - BAY * .5;
  vec3 water = mix(vec3(.15, .56, .58), vec3(.08, .14, .08), smoothstep(0., .9, d));
  if (isPool()) water = mix(water, vec3(.30, .85, .95), k);
  float caustic = pow(.5 + .5 * sin(b.x * 4. + sin(b.z * 3. + time) * 1.6 + time), 6.) + pow(.5 + .5 * sin(b.z * 4.3 + sin(b.x * 3.4 - time) * 1.7), 6.);
  float lit = mix(.55 * ambient() + .5 * lampPower(b.z) / (1. + lz * lz * .2), isPool() ? 1.05 : .4, k);
  vec3 bed = water * (1. - .45 * tiles(chart(b), tw)) * (lit + glowAt(p, n) * 1.4) + caustic * .09 * (1. - d * .6) * ambient();
  float fres = .06 + .94 * pow(1. - max(0., dot(-rd, n)), 4.);
  fres = mix(fres, min(.7, fres * 1.5 + .14), seen.a);
  if (isHell()){ bed = mix(bed, vec3(.055, .007, .004) + glowAt(p, n) * .05, k); fres = mix(fres, .2 + fres, k); }
  vec3 spark = glowCol * pow(max(0., dot(rr, normalize(glowPos - p))), 60.) * (ending > 1.5 && ending < 2.5 ? .3 - .24 * k : .3);
  if (isHell() && k > .01){ // the water burns along the sides, and carries the light of it towards the middle
    vec3 q = vec3(p.x - bend(p.z) + n.x * 2., 0., p.z);
    float ax = abs(q.x), z = p.z - gate, on = k * smoothstep(1.2, 3., z) * smoothstep(25., 23., z);
    spark += burn(tongues(q, 1.7)) * on * (.55 * smoothstep(3.7, 4.7, ax) + .22 * exp(-abs(ax - 4.) * 1.1) * (.5 + .5 * sin(p.z * 9. + n.z * 40.)));
  }
  return fog(mix(bed, refl, clamp(fres, 0., .85)) + spark, tw, p.z);
}

void main(){
  vec2 uv = (gl_FragCoord.xy * 2. - res) / res.y;
  vec3 rd = normalize(cf * lens + cr * uv.x + cu * uv.y);
  float t = march(ro, rd, 60., 1);
  float tw = rd.y < 0. ? -ro.y / rd.y : 1e5;
  if (isCosmic() && tw < 1e4){
    vec3 w = ro + rd * tw;
    if (w.z > gate && abs(w.x - bend(w.z)) > HALF_W) tw = 1e5; // over the edge
  }
  if (mouthR > 0. && rd.z > 0. && ro.z < mouth.z){ // seen through the opening of the slide there is no river
    float tc = (mouth.z - ro.z) / rd.z;
    if (t > tc && length((ro + rd * tc).xy - mouth.xy) < mouthR) tw = 1e5;
  }
  float d = min(t, tw);
  vec3 hit = ro + rd * d;
  vec3 col = isCosmic() && d > 58. ? space(rd) : isHell() && t > 58. && t < tw ? vec3(2.3, 1.0, .30) : tw < t ? shadeWater(hit, rd, tw) : inPipe(hit) ? shadePipe(hit, normalAt(hit)) : fog(shadeWall(hit, t), t, hit.z);
  if (isHell()) col += fire(ro, rd, d, hash(gl_FragCoord.xy + fract(time)));
  gl_FragColor = vec4(expose(col + halo(rd, d)), sqrt(min(d, 60.) / 60.));
}`;

  const MODEL_VERT = `
precision highp float;
attribute vec3 p, n, c, m;
uniform mat4 model;
uniform vec3 ro, cf, cr, cu, tintA, tintB, tintC;
uniform float lens, aspect, mirror, time;
varying vec3 vWorld, vSeen, vNormal, vColor, vObj;
varying vec2 vMat;
void main(){
  vec3 w = (model * vec4(p, 1.)).xyz;
  vec3 s2 = vec3(dot(model[0].xyz, model[0].xyz), dot(model[1].xyz, model[1].xyz), dot(model[2].xyz, model[2].xyz));
  vNormal = mat3(model[0].xyz, model[1].xyz, model[2].xyz) * (n / s2);
  vWorld = w; vObj = p; vMat = m.xy;
  vColor = c * (m.z < .5 ? tintC : m.z < 1.5 ? tintA : tintB);
  if (mirror < 0.) w.y = -w.y;
  vSeen = w;
  vec3 v = w - ro;
  float z = dot(v, cf);
  gl_Position = vec4(dot(v, cr) * lens / aspect, dot(v, cu) * lens, (z * 70.1 - 14.) / 69.9, z);
}`;

  // kind: 0 solid, 1 contact shadow, 2 ripples, 3 picture (screen, photograph), 4 tiled
  const MODEL_FRAG = COMMON + `
uniform sampler2D back, picture;
uniform float mirror, kind, emit;
varying vec3 vWorld, vSeen, vNormal, vColor, vObj;
varying vec2 vMat;
// Between the water and something in an alcove there may be a wall: the light has to come through the arch.
bool walledOff(){
  vec3 w = mix(ro, vSeen, ro.y / (ro.y - vSeen.y)); // where it meets the water
  if (vWorld.z > gate - 1.) { // it would have to be seen through the mouth of the last tunnel
    if (w.z > gate) return false;
    vec3 a = mix(w, vWorld, (gate - w.z) / (vWorld.z - w.z)), b = mix(w, vWorld, max(0., gate - 5. - w.z) / (vWorld.z - w.z));
    return a.y > CEIL || abs(chart(a).x) > HALF_W || abs(chart(b).x) > HALF_W;
  }
  float from = abs(chart(w).x), to = abs(chart(vWorld).x);
  if (to <= HALF_W || from >= HALF_W) return false;
  vec3 c = mix(w, vWorld, (HALF_W - from) / (to - from));
  float mz = mod(c.z, BAY) - BAY * .5;
  return length(vec2(mz, max(0., c.y - 1.2))) > 1.6;
}
void main(){
  float dist = length(vSeen - ro);
  bool through = inPipe(vWorld); // someone on their way down the slide
  if (mirror < 0.) { if (vWorld.y < .01 || through || walledOff()) discard; }
  else {
    float wall = texture2D(back, gl_FragCoord.xy / res).a;
    wall = wall * wall * 60.;
    if (vSeen.y < 0. && !through) { if (wall < dist * ro.y / (ro.y - vSeen.y) - .3) discard; } // only where there is water
    else if (wall < dist - .22) discard;
  }

  if (kind > .5 && kind < 1.5) { gl_FragColor = vec4(0., .015, .015, .5 * (1. - smoothstep(.35, 1., length(vObj.xz)))); return; }
  if (kind > 1.5 && kind < 2.5) {
    float r = length(vObj.xz);
    float w = pow(.5 + .5 * sin(r * 26. - time * 3.2), 5.) * (1. - r) * smoothstep(.15, .35, r);
    gl_FragColor = vec4(vec3(.72, .85, .80) * (ambient() * .8 + glowAt(vWorld, vec3(0., 1., 0.))), w * .42);
    return;
  }

  vec3 n = normalize(vNormal);
  vec3 view = normalize(ro - vWorld);
  if (dot(n, view) < 0. && kind > 2.5) n = -n;
  float k = beyond(vWorld.z);
  float d = gloom(vWorld.z);
  vec3 q = vec3(chart(vWorld).x, vWorld.yz);
  float lampZ = mod(q.z, BAY) - BAY * .5;
  vec3 toLamp = vec3(-q.x, CEIL - .1 - q.y, -lampZ);
  float ld = length(toLamp); toLamp /= ld;
  float lamp = lampPower(q.z) * mix(1.9, 1.4, d) / (1. + ld * ld * .14);

  vec3 col = vColor;
  if (kind > 3.5) {
    vec3 an = abs(n); vec2 uv = an.y > .6 ? vWorld.xz : (an.x > an.z ? vWorld.zy : vWorld.xy);
    vec2 g = abs(fract(uv / .17) - .5);
    col *= (1. - .5 * smoothstep(.44, .48, max(g.x, g.y))) * (.92 + .1 * hash(floor(uv / .17)));
  } else col *= .9 + .16 * hash(floor(vObj.xy * 60.) + floor(vObj.z * 60.));

  vec3 light = vec3(mix(.40, .22, d) * ambient() * (.65 + .35 * n.y));
  light += lamp * max(0., dot(n, toLamp) * .75 + .25);
  light += vec3(.05, .16, .16) * ambient() * max(0., -n.y); // bounce from the water
  if (isPool()) light = mix(light, vec3(.95) * (.7 + .3 * n.y), k);
  if (isCosmic()) light = mix(light, vec3(.50, .58, .85) * (.75 + .25 * n.y) + lamp * .5, k);
  if (isHell()) light = mix(light, vec3(1.0, .30, .12) * (.34 + .16 * n.y) + vec3(2.4, .62, .14) * (.55 * max(0., n.z) + pow(1. - max(0., dot(n, view)), 2.5)), k); // seen against the fire
  vec3 glow = glowAt(vWorld, n);
  float wet = smoothstep(.22, .0, vWorld.y); // darker and shinier where the water has been
  col *= 1. - wet * .35;
  float gloss = vMat.y + wet * .4;
  vec3 h1 = normalize(toLamp + view), h2 = normalize(normalize(glowPos - vWorld) + view);
  float rim = pow(1. - max(0., dot(n, view)), 3.);
  vec3 lit = col * (light + glow);
  lit += gloss * (lamp * .55 * pow(max(0., dot(n, h1)), 28.) + glow * .8 * pow(max(0., dot(n, h2)), 28.) + rim * .10 * ambient());
  if (kind > 2.5 && kind < 3.5) { vec3 pic = texture2D(picture, vObj.xy + .5).rgb; lit = pic * (light * .8 + glow * .3) * (1. - step(.01, emit)) + pic * emit; }
  else lit += col * max(vMat.x, emit);
  if (through) lit *= exp(-(vWorld.z - mouth.z) * .9);
  else lit = fog(lit, dist, vWorld.z);
  if (isHell() && mirror > 0.) lit += fire(ro, normalize(vSeen - ro), dist, hash(gl_FragCoord.xy + fract(time)));

  if (mirror < 0.) { gl_FragColor = vec4(lit * .5, 1.); return; } // the water does the rest
  float a = 1.;
  if (vWorld.y < 0. && !through) { // under the surface: sinking into the colour of the water
    vec3 water = mix(vec3(.12, .42, .44), vec3(.05, .09, .05), smoothstep(0., .9, d)) * (.5 * ambient() + lamp + glow);
    if (isHell()) water = mix(water, vec3(.06, .008, .005), k);
    lit = mix(water, lit, exp(vWorld.y * 3.2));
    a = .72 * exp(vWorld.y * 1.9);
  }
  gl_FragColor = vec4(expose(lit), a);
}`;

  const FLAT_VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
  const COPY = 'precision highp float; uniform sampler2D back; uniform vec2 res; void main(){ gl_FragColor = vec4(texture2D(back, gl_FragCoord.xy / res).rgb, 1.); }';
  const TAPE = `
precision highp float;
uniform sampler2D back; uniform vec2 res; uniform float time, dread, glitch, flash;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 uv = gl_FragCoord.xy / res;
  float band = floor(uv.y * 28. + time * 3.);
  uv.x += glitch * .12 * (hash(vec2(band, floor(time * 14.))) - .5);
  vec2 split = vec2((.7 + glitch * 6.) / res.x, 0.);
  vec3 col = vec3(texture2D(back, uv + split).r, texture2D(back, uv).g, texture2D(back, uv - split).b);
  col = pow(max(col, 0.), vec3(.95, 1., 1.03));
  col += flash * vec3(.95, 1., .97);
  col *= .955 + .045 * sin(gl_FragCoord.y * 3.14159 * .5);
  col += (hash(gl_FragCoord.xy + fract(time) * 91.) - .5) * (.045 + .05 * dread + glitch * .25);
  vec2 v = gl_FragCoord.xy / res - .5;
  col *= 1. - dot(v, v) * (.7 + dread * .7);
  gl_FragColor = vec4(col, 1.);
}`;

  LR.Stage = class {
    constructor(canvas) {
      this.canvas = canvas;
      this.z = 0;
      this.speed = 1;
      this.targetSpeed = 1;
      this.anchor = null; // somewhere to come to rest
      this.dread = 0;
      this.targetDread = 0;
      this.glitch = 0;
      this.gate = NO_GATE;
      this.ending = 'none';
      this.kink = 0;
      this.look = { yaw: 0, pitch: 0, lens: 1.25 };
      this.targetLook = { yaw: 0, pitch: 0, lens: 1.25 };
      this.time = 0;
      this.detail = 288; // rows of canal; lowered on slow machines
      this.onFrame = null; // builds this frame's models
      this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.picture = document.createElement('canvas'); // what the monitor or the photograph shows
      this.picture.width = 256;
      this.picture.height = 192;
      this.reset();
      this.gl = canvas.getContext('webgl', { antialias: false, alpha: false });
      try { if (this.gl) this.build(); } catch (e) { console.error(e); this.gl = null; }
      if (!this.gl) canvas.classList.add('no-webgl');
      new ResizeObserver(() => this.resize()).observe(canvas);
      this.resize();
      this.aim();
      this.last = performance.now();
      requestAnimationFrame((t) => this.frame(t));
    }

    // ---------- set-up ----------

    program(vert, frag) {
      const gl = this.gl;
      const prog = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(prog, s);
      }
      ['p', 'n', 'c', 'm'].forEach((a, i) => gl.bindAttribLocation(prog, i, a));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) { const { name, type } = gl.getActiveUniform(prog, i); u[name] = { at: gl.getUniformLocation(prog, name), type }; }
      return { prog, u };
    }

    set(p, values) {
      const gl = this.gl;
      for (const name in values) {
        const u = p.u[name];
        if (!u) continue;
        const v = values[name];
        if (u.type === gl.FLOAT) gl.uniform1f(u.at, v);
        else if (u.type === gl.SAMPLER_2D) gl.uniform1i(u.at, v);
        else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.at, v);
        else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.at, v);
        else gl.uniformMatrix4fv(u.at, false, v);
      }
    }

    build() {
      const gl = this.gl;
      this.canal = this.program(FLAT_VERT, CANAL);
      this.models = this.program(MODEL_VERT, MODEL_FRAG);
      this.copy = this.program(FLAT_VERT, COPY);
      this.tape = this.program(FLAT_VERT, TAPE);
      this.quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      this.meshes = {};
      this.waiting = Object.keys(LR.recipes); // grown one per frame, or at once when needed
      const target = (depth) => {
        const t = { tex: gl.createTexture(), fb: gl.createFramebuffer(), depth: depth ? gl.createRenderbuffer() : null };
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        return t;
      };
      this.far = target(false);
      this.full = target(true);
      this.mirrored = target(true);
      this.pic = target(false);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    }

    resize() {
      const aspect = Math.min(3, this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight)) || 1.78;
      this.H = 432;
      this.W = Math.round(this.H * aspect);
      this.canvas.height = this.H;
      this.canvas.width = this.W;
      if (!this.gl) return;
      const gl = this.gl;
      const size = (t, w, h) => {
        t.w = w; t.h = h;
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
        if (t.depth) {
          gl.bindRenderbuffer(gl.RENDERBUFFER, t.depth);
          gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.depth);
        }
      };
      size(this.far, Math.round(this.detail * aspect), this.detail);
      size(this.full, this.W, this.H);
      size(this.mirrored, this.W, this.H);
    }

    mesh(name) {
      if (this.meshes[name]) return this.meshes[name];
      const gl = this.gl;
      const { v, i } = LR.recipes[name]();
      const m = { vb: gl.createBuffer(), ib: gl.createBuffer(), count: i.length };
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
      gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
      return (this.meshes[name] = m);
    }

    // ---------- the canal and the camera ----------

    // The blind passage before the gate; the shader has the same formulas.
    shift(z) {
      const ramp = (u) => { const t = Math.max(0, Math.min(1, u / 3)); return 3 * t * t * t * (1 - 0.5 * t) + Math.max(0, u - 3); };
      const u = z - this.gate + 19;
      return u < 0 ? 0 : 2.1 * (ramp(u) - ramp(u - 10)) + this.kink * ramp(u - 34);
    }
    slant(z) {
      const step = (u) => { const t = Math.max(0, Math.min(1, u / 3)); return t * t * (3 - 2 * t); };
      const u = z - this.gate + 19;
      return 2.1 * (step(u) - step(u - 10)) + this.kink * step(u - 34);
    }
    bend(z) { return 2.6 * Math.sin(z * 0.11) + 1.5 * Math.sin(z * 0.057 + 1) + this.shift(z); }

    // The z reached by floating d metres on from z: less than z + d where the canal runs off sideways.
    along(z, d) {
      const n = Math.ceil(Math.abs(d) / 0.25);
      for (let i = 0; i < n; i++) z += d / n / Math.hypot(1, this.slant(z));
      return z;
    }

    // A frame standing on the water: lane = metres from the middle, turned along the current.
    canalFrame(lane, y, z, turn = true) {
      const s = this.slant(z), l = Math.hypot(1, s);
      const m = LR.M.move(LR.M.id(), this.bend(z) + lane / l, y, z - (lane * s) / l);
      return turn ? LR.M.ry(m, Math.atan(this.bend(z + 0.5) - this.bend(z - 0.5))) : m;
    }

    // Put a corner ahead of the camera, hiding the given ending. again: the canal behind it soon turns once more
    setCorner(ending, again = false) {
      this.ending = ending;
      this.gate = this.z + 25;
      this.kink = 0;
      const mid = this.gate + 12, curve = this.bend(mid + 8) - 2 * this.bend(mid) + this.bend(mid - 8);
      if (again) this.kink = curve < 0 ? -1.4 : 1.4; // the way it was turning already
      this.glitch = 1;
    }
    clearCorner() { this.ending = 'none'; this.gate = NO_GATE; this.kink = 0; this.glitch = 1; }
    // Guarantees we are really behind the corner, even if someone skipped ahead.
    passCorner() { this.z = Math.max(this.z, this.gate + 1); }

    aim() {
      const { yaw, pitch, lens } = this.look;
      const bob = Math.sin(this.time * 0.9) * 0.04;
      const norm = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
      const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const x = this.bend(this.z);
      const ahead = this.along(this.z, 3.5);
      const heading = Math.atan2(this.bend(ahead) - x, ahead - this.z) + yaw;
      const tilt = -0.0855 + pitch;
      const f = [Math.sin(heading) * Math.cos(tilt), Math.sin(tilt), Math.cos(heading) * Math.cos(tilt)];
      let r = norm(cross([0, 1, 0], f));
      let u = cross(f, r);
      const c = Math.cos(bob * 0.5), s = Math.sin(bob * 0.5);
      [r, u] = [r.map((v, i) => v * c + u[i] * s), u.map((v, i) => v * c - r[i] * s)];
      this.cam = { ro: [x, 1.55 + bob + (this.heave || 0), this.z], cf: f, cr: r, cu: u, lens };
    }

    // World point -> position in units of screen height, origin top centre.
    project([x, y, z]) {
      const { ro, cf, cr, cu, lens } = this.cam;
      const v = [x - ro[0], y - ro[1], z - ro[2]];
      const dot = (a) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
      const depth = Math.max(0.1, dot(cf));
      return { x: (lens * dot(cr)) / depth / 2, y: 0.5 - (lens * dot(cu)) / depth / 2 };
    }

    // ---------- this frame's models ----------

    reset() {
      this.solids = [];
      this.decals = [];
      this.power = 1; // the lamps: 0 = blackout
      this.flash = 0;
      this.glow = { pos: [0, 1, 0], col: [0, 0, 0] };
      this.hasPicture = false;
      this.mouth = null; // { at, r, lean }: the opening of the slide, see pipeAt
    }

    // look: { a, b, c: tints, emit, kind, only: 'mirror' | 'world' }
    add(name, matrix, look = {}) { this.solids.push({ name, matrix, ...look }); }
    decal(kind, matrix) { this.decals.push({ name: 'disc', matrix, kind }); }

    // ---------- drawing ----------

    frame(now) {
      requestAnimationFrame((t) => this.frame(t));
      const dt = Math.max(0, Math.min(0.1, (now - this.last) / 1000)); // the first frame may be stamped before we were built
      this.last = now;
      this.pace = lerp(this.pace || 16, dt * 1000, 0.02);
      if (this.pace > 32 && this.detail > 160 && now > 9000) { this.detail -= 48; this.pace = 16; this.resize(); }
      this.time = (now / 1000) % 1000;
      this.speed = this.anchor === null ? lerp(this.speed, this.targetSpeed * 1.6, Math.min(1, dt * 1.8)) : Math.max(0.03, Math.min(3.4, this.speed + dt * 4, (this.anchor - this.z) * 1.15));
      this.z = this.along(this.z, dt * this.speed);
      this.dread = lerp(this.dread, this.targetDread, Math.min(1, dt * 0.7));
      this.glitch *= Math.exp(-dt * 2.5);
      for (const k in this.look) this.look[k] = lerp(this.look[k], this.targetLook[k], Math.min(1, dt * 1.5));
      this.aim();
      this.reset();
      if (this.onFrame) this.onFrame(dt);
      if (this.gl) this.render();
    }

    render() {
      const gl = this.gl;
      if (this.waiting.length) this.mesh(this.waiting.shift());
      if (this.covered) { this.pace = 16; return; } // behind the pictures of the prologue there is nobody to see it
      const shared = {
        ...this.cam, time: this.time, dread: this.dread, gate: this.gate, kink: this.kink, ending: ENDINGS[this.ending], power: this.power,
        glowPos: this.glow.pos, glowCol: this.glow.col, glitch: this.calm ? 0 : this.glitch, flash: this.calm ? Math.min(0.15, this.flash) : this.flash,
        mouth: this.mouth ? this.mouth.at : [0, 0, 0], mouthR: this.mouth ? this.mouth.r : 0, mouthX: this.mouth ? this.mouth.lean : 0,
        aspect: this.W / this.H, back: 0, picture: 1, mirrored: 2,
      };
      const models = () => {
        gl.useProgram(this.models.prog);
        this.set(this.models, { ...shared, res: [this.W, this.H] });
        for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
      };
      const flat = (program, target, w, h) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        gl.viewport(0, 0, w, h);
        gl.useProgram(program.prog);
        this.set(program, { ...shared, res: [w, h] });
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
        for (let i = 1; i < 4; i++) gl.disableVertexAttribArray(i);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.pic.tex);
      if (this.hasPicture) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.picture);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, null);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.mirrored.fb);
      gl.viewport(0, 0, this.W, this.H);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      models();
      this.pass(this.solids.filter((s) => s.only !== 'world'), -1);

      gl.disable(gl.DEPTH_TEST);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.mirrored.tex);
      gl.activeTexture(gl.TEXTURE0);
      flat(this.canal, this.far.fb, this.far.w, this.far.h);
      gl.bindTexture(gl.TEXTURE_2D, this.far.tex);
      flat(this.copy, this.full.fb, this.W, this.H);

      models();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      this.pass(this.decals, 1);
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      this.pass(this.solids.filter((s) => s.only !== 'mirror'), 1);

      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindTexture(gl.TEXTURE_2D, this.full.tex);
      flat(this.tape, null, this.W, this.H);
      this.remember();
    }

    // Keeps small pictures of the screen: a feed that runs a second behind.
    remember() {
      const keep = (canvas) => {
        const w = Math.min(this.W, (this.H * 4) / 3);
        canvas.getContext('2d').drawImage(this.canvas, (this.W - w) / 2, 0, w, this.H, 0, 0, 256, 192);
      };
      const blank = () => Object.assign(document.createElement('canvas'), { width: 256, height: 192 });

      if (this.filming && this.time - (this.lastShot || 0) > 0.12 || this.lastShot > this.time) {
        this.lastShot = this.time;
        this.feed = this.feed || Array.from({ length: 9 }, blank);
        this.feed.push(this.feed.shift());
        keep(this.feed[8]);
      }
    }

    pass(items, mirror) {
      const gl = this.gl;
      const white = [1, 1, 1];
      this.set(this.models, { mirror });
      for (const it of items) {
        const m = this.mesh(it.name);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
        for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 48, i * 12);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
        this.set(this.models, { model: it.matrix, tintA: it.a || white, tintB: it.b || white, tintC: it.c || white, emit: it.emit || 0, kind: it.kind || 0 });
        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
      }
    }
  };
})();
