// Three game materials and a silhouette pass. They inherit Blood XR's camera,
// instance layout and multiview path. No full-screen buffer or postprocessing.
const vertex = `
layout(location=0) in vec3 a_pos;
layout(location=1) in vec4 a_normal;
layout(location=2) in vec2 a_uv;
layout(location=3) in vec3 i_pos;
layout(location=4) in vec4 i_tint;
layout(location=5) in vec4 i_rot;
layout(location=6) in vec4 i_scale;

out mediump vec3 facing;
out highp vec3 local;
out highp vec3 world;
out highp vec3 ray;
out highp vec2 uv;
flat out mediump vec4 paint;
flat out mediump float flash;

vec3 rotate(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  local = a_pos;
  world = i_pos + rotate(i_rot, a_pos * i_scale.xyz);
  // Leaves and reeds lean with a slow gust and shiver on top of it.
  if (a_uv.y == 5.0) {
    float tall = max(0.0, world.y);
    float beat = mod(e_lamp_color.w, 1024.0);
    float gust = sin(beat * 0.9 + world.x * 0.23 + world.z * 0.31);
    float shiver = sin(beat * 2.9 + world.x * 3.1 + world.z * 2.3);
    world.xz += vec2(0.034, 0.016) * tall * (gust + 0.6) + vec2(0.006, 0.009) * tall * shiver;
  }
  facing = rotate(i_rot, normalize(a_normal.xyz / max(abs(i_scale.xyz), vec3(0.00001))));
  ray = world - VIEW.eye.xyz;
  uv = a_uv;
  flash = i_scale.w;
  highp uint rgb = uint(max(0.0, a_uv.x));
  paint = vec4(vec3(uvec3(rgb >> 16, rgb >> 8, rgb) & 255u) / 255.0 * i_tint.rgb, a_uv.y);
#if SHADE == 99
  // A thin ink stroke can disappear between pixels on the far flights.
  float stroke = m_params.x * i_scale.x;
  if (m_params.y > 0.5) stroke = max(stroke, min(0.027, length(ray) * 0.0018));
  world += facing * stroke;
#endif
  gl_Position = VIEW.viewproj * vec4(world, 1.0);
}`;

const fragment = `
in mediump vec3 facing;
in highp vec3 local;
in highp vec3 world;
in highp vec3 ray;
in highp vec2 uv;
flat in mediump vec4 paint;
flat in mediump float flash;
uniform mediump sampler2D u_texture;
out vec4 color;

vec3 srgb(vec3 linear) {
  return max(1.055 * pow(max(linear, vec3(0.0)), vec3(0.41666667)) - 0.055, vec3(0.0));
}

// e_ground.x deepens the evening for a legend. e_ground.y rolls a mist across
// the water that thickens with distance. e_ground.z fades in a new ground.
vec3 mood(vec3 c, float far) {
  // Deepen the painting's own colours. Near things, such as the bird, stay lit.
  c = mix(c, c * (0.30 + 0.52 * c) + vec3(0.012,0.0,0.022), e_ground.x * mix(0.45, 1.0, far));
  c = mix(c, vec3(0.74,0.78,0.79) * mix(vec3(1), e_horizon.rgb, 0.7), e_ground.y * far);
  return mix(c, vec3(0.010,0.022,0.020), e_ground.z);
}

// Only the flock sets m_params.y on its two passes. Pick up a little
// moonlight on the top edges at the darker lakes.
float dusk() {
  return 1.0 - smoothstep(0.35, 0.43, dot(e_top.rgb, vec3(0.21,0.72,0.07)));
}

// Light has the colour of the painting behind it. e_horizon tints the lit
// side, e_top the shaded side and e_sun_color the rim facing the sun.
// Finish 1 is blued steel or brass, 2 wood, 3 unshaded, 4 plumage, 5 leaves.
vec3 ink() {
  vec3 n = normalize(facing);
  vec3 v = normalize(-ray);
  // The key swings a little towards the sun and stays in front of the
  // player, so a target never turns into a black cutout against the sky.
  float key = dot(n, normalize(vec3(-0.30 + 0.62 * e_sun.x, 0.81, 0.35)));
  float rim = 1.0 - abs(dot(n,v));
  float light = 0.58 + 0.25 * smoothstep(-0.20,-0.11,key)
               + 0.18 * smoothstep(0.28,0.36,key) + 0.09 * smoothstep(0.83,0.90,key);
  float sun = max(0.0,dot(n,normalize(e_sun.xyz)));
  vec3 c = paint.rgb;
  float gloss = 0.0;
  if (paint.a == 1.0) {
    float r = reflect(-v, n).y;
    gloss = 0.12 * smoothstep(0.2, 0.37, r) + 0.32 * smoothstep(0.87,0.94,r)
          + 0.23 * (1.0 - smoothstep(0.0,0.09,abs(r+0.35)));
    light *= 0.6 + 0.4 * smoothstep(-0.17,0.06,r);
  } else if (paint.a == 2.0) {
    highp float line = (local.y + 0.37 * local.x) * 825.0 + 2.0*sin(local.z*13.0 + local.y*87.0);
    float width = fwidth(line);
    float grain = sin(line) * cos(0.39 * line + local.z * 22.0);
    light *= 0.94 + grain * 0.16 * (1.0 - smoothstep(1.0,4.0,width));
  } else if (paint.a == 3.0) {
    return c;
  } else if (paint.a == 4.0) {
    gloss = 0.13 * smoothstep(0.70,0.84,key);
  } else if (paint.a == 5.0) {
    // Stems sink into shade. Sun shines through whatever it stands behind.
    highp vec3 q = world * 4.6;
    float leaf = sin(q.x * 1.3 + 1.7 * sin(q.y * 1.1)) * sin(q.y * 1.7 + 1.7 * sin(q.z * 1.3));
    light += (0.15 * smoothstep(0.16, 0.24, leaf) - 0.12 * smoothstep(0.16, 0.24, -leaf)) * smoothstep(0.9, 1.6, world.y);
    light = mix(light, 1.0, 0.18) * (0.62 + 0.38 * smoothstep(0.0, 0.75, world.y));
    float through = max(0.0, dot(-v, e_sun.xyz));
    c += c * e_sun_color.rgb * 0.75 * through * through * through;
  }
  else if (paint.a == 6.0) {
    // Broad strokes across the land, damp where it meets the lake.
    float patch_ = sin(world.x * 1.1 + 1.9 * sin(world.z * 0.7)) * sin(world.z * 0.9 + world.x * 0.4);
    light = (0.80 + 0.14 * smoothstep(0.10, 0.16, patch_)) * (0.70 + 0.30 * smoothstep(0.02, 0.10, world.y));
  }
  c *= light * mix(e_top.rgb, e_horizon.rgb, smoothstep(0.52, 0.94, light));
  c += vec3(0.015,0.025,0.044)*(1.0-light);
  c += gloss * e_horizon.rgb;
  c += e_sun_color.rgb * smoothstep(0.42,0.72,sun) * smoothstep(0.29,0.60,rim) * 0.52;
  if (m_params.y > 0.5) {
    c += dusk() * (0.17 * paint.rgb + vec3(0.23,0.33,0.43) * smoothstep(0.34,0.79,rim) * smoothstep(-0.3,0.6,n.y));
  }
  // A shot throws a moment of warm light on whatever is close to the muzzle.
  if (e_lamp_color.r + e_lamp_color.b > 0.0) {
    highp vec3 lamp = e_lamp.xyz - world;
    highp float glow = max(0.0, 1.0 - dot(lamp, lamp) * e_lamp.w);
    c += paint.rgb * e_lamp_color.rgb * glow * glow * (0.35 + 0.65 * max(0.0, dot(n, normalize(lamp))));
  }
  if (paint.a < 5.0) c = mix(c,vec3(0.022,0.044,0.048),smoothstep(0.81,0.94,rim)*0.9);
  return mix(c,vec3(1,0.87,0.57),clamp(flash,0.0,1.0));
}

// A painting covers the front half of the world. Its edges would stretch
// without end under a plain projection, so blend in an even spread of angles.
highp float panorama(highp float x) {
  highp float s = mix(x, asin(clamp(x,-1.0,1.0)) * 0.63662, 0.38);
  return clamp(0.5 + 0.5 * s + (0.5 * m_params.y * s + m_params.z) * (1.0 - s*s), 0.001, 0.999);
}

// Sky for any direction above the horizon. The artwork ends at a different
// elevation at each lake. Roll its last strip into the zenith, never stretch it.
vec3 heaven(highp float x, highp float up, float blur) {
  highp float row = m_params.x - up * (0.87 + m_params.w);
  highp float top = max(0.0, 0.19 - row);
  highp float y = max(row, 0.19 / (1.0 + top * 5.26316));
  vec3 sky = texture(u_texture, vec2(panorama(x), y), blur).rgb;
  vec3 zenith = m_color.rgb * mix(1.0, 0.48, smoothstep(0.70, 1.52, up));
#if SHADE == 98
  zenith = sky;
#endif
  return mix(sky, zenith, smoothstep(0.0, 0.32, top));
}

void main() {
#if SHADE == 96
  float reach = length(ray);
  float veil = m_params.y > 0.5 ? 0.45 : 0.90;
  color = vec4(mood(ink(), veil * smoothstep(3.6, 13.0, reach)),1);
#elif SHADE == 97
  highp vec3 d = normalize(ray);
  float up = asin(clamp(d.y, -1.0, 1.0));
  vec3 sky = heaven(d.x / max(0.001, length(d.xz)), up, 0.0);
  color = vec4(mood(srgb(sky), 0.93 * (1.0 - smoothstep(0.10, 0.62, up))),1);
#elif SHADE == 98
  // Waves are anchored in metres, so leaning or walking changes the view.
  // Four trains cross at uneven angles. The shorter ones fade out before
  // they are too fine to draw.
  highp vec3 d = normalize(ray);
  highp float t = mod(e_lamp_color.w,1024.0);
  highp vec2 p = world.xz;
  highp float far = length(ray);
  p += 0.22 * vec2(sin(p.y * 0.83 + t * 0.31), cos(p.x * 0.71 - t * 0.27));
  highp vec4 phase = vec4(dot(p, vec2(0.55, 1.70)) + t * 0.90, dot(p, vec2(-1.60, 2.90)) - t * 1.25,
                          dot(p, vec2(3.90, 5.10)) + t * 1.90, dot(p, vec2(-7.70, 8.90)) - t * 2.60);
  vec4 size = vec4(0.046, 0.040, 0.030, 0.022) * (1.0 - smoothstep(vec4(34.0, 22.0, 12.0, 7.0), vec4(66.0, 40.0, 23.0, 14.0), vec4(far)));
  vec4 tilt = cos(phase) * size;
  vec2 slope = tilt.x * vec2(0.31,0.95) + tilt.y * vec2(-0.48,0.88) + tilt.z * vec2(0.61,0.79) + tilt.w * vec2(-0.65,0.76);
  vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 r = reflect(d, n);
  r.y = abs(r.y);
  float flatness = max(0.001, length(r.xz));
  vec3 mirror = heaven(r.x / flatness, asin(clamp(r.y, 0.0, 1.0)), 0.6);
  float facing = max(0.0, -dot(d, n));
  float fresnel = 0.10 + 0.86 * pow(1.0 - facing, 3.2);
  // Look down and you see into the lake. A paler shelf runs around the dock.
  vec3 deep = m_color.rgb * (1.15 + 2.6 * (tilt.x + tilt.y + tilt.z));
  // Lean towards the painter's water, so a gold sky doesn't turn teal to olive.
  highp float along = panorama(d.x / max(0.001,length(d.xz)));
  vec3 hue = textureLod(u_texture, vec2(along, 0.90), 5.0).rgb;
  vec3 lake = mix(deep, mix(mirror, hue, 0.42), fresnel);
  // The painter's own water holds the far shore, where strokes are crisp.
  highp float y = m_params.x + 0.006 + (0.99-m_params.x) * (1.0 - exp(min(0.0, d.y) * 6.5));
  vec3 painted = texture(u_texture, vec2(along + slope.x * 0.10, clamp(y + slope.y * 0.12, m_params.x + 0.004, 0.997))).rgb;
  lake = mix(painted, lake, smoothstep(0.035, 0.20, -d.y));
  // Flat brush strokes of light on the crests, then the sun's own road.
  highp float wave = phase.y + 1.4 * sin(phase.x);
  float crest = sin(wave) + 0.55 * sin(phase.z);
  float edge = fwidth(crest) + 0.02;
  // Keep only the near lip of a crest, in drifting patches, so no two waves match.
  float lip = smoothstep(0.15, 0.75, cos(wave));
  float patches = smoothstep(0.25, 0.75, sin(p.x * 0.43 + 2.1 * sin(p.y * 0.19 + t * 0.05)) * cos(p.y * 0.61 - 1.7 * sin(p.x * 0.27) - t * 0.07));
  lake += m_emissive.rgb * (1.0 - smoothstep(0.035, 0.035 + edge, abs(crest - 1.0))) * lip * patches * (0.05 + 0.32 * dot(lake,vec3(0.30,0.49,0.21))) * smoothstep(0.03,0.16,-d.y);
  vec3 chop = normalize(vec3(-slope.x * 2.4, 1.0, -slope.y * 2.4));
  float road = dot(reflect(d, chop), e_sun.xyz);
  lake += e_sun_color.rgb * e_sun_color.rgb * (0.75 * smoothstep(0.984, 0.991, road) + 0.10 * smoothstep(0.90, 0.99, road)) * smoothstep(5.0, 15.0, far);
  // The dock keeps the light off the water beneath it.
  highp vec2 q = abs(world.xz - vec2(0.0, -0.5)) - vec2(2.25, 2.65);
  float shade = 1.0 - smoothstep(-0.2, 0.75, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0));
  lake *= 1.0 - 0.52 * shade;
  color = vec4(mood(srgb(lake), 0.90 * smoothstep(5.0, 22.0, far)),1);
#elif SHADE == 99
  if (gl_FrontFacing) discard;
  vec3 edge = vec3(0.025,0.043,0.053);
  bool flock = m_params.y > 0.5;
  if (flock) edge = mix(edge, vec3(0.76,0.89,1.0), dusk() * smoothstep(0.12,0.62,facing.y));
  color = vec4(mood(edge, (flock ? 0.26 : 0.90) * smoothstep(3.6, 13.0, length(ray))),1.0);
#endif
}`;

export function huntProgram(top, views, cameras, blocks) {
  return {
    vertex: `${top}\nprecision highp float;\n${views}\n${cameras}\n${blocks}\n${vertex}`,
    fragment: `${top}\nprecision mediump float;\n${blocks}\n${fragment}`,
  };
}
