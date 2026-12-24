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
  facing = rotate(i_rot, normalize(a_normal.xyz / max(abs(i_scale.xyz), vec3(0.00001))));
  ray = world - VIEW.eye.xyz;
  uv = a_uv;
  flash = i_scale.w;
  highp uint rgb = uint(max(0.0, a_uv.x));
  paint = vec4(vec3(uvec3(rgb >> 16, rgb >> 8, rgb) & 255u) / 255.0 * i_tint.rgb, a_uv.y);
#if SHADE == 99
  world += facing * m_params.x * i_scale.x;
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

// e_ground.x darkens the evening for a legend. e_ground.y rolls a mist across
// the water that thickens with distance.
vec3 mood(vec3 c, float far) {
  float grey = dot(c, vec3(0.30, 0.55, 0.15));
  c = mix(c, mix(vec3(grey), vec3(0.10,0.05,0.16), 0.30) * 0.62, e_ground.x);
  return mix(c, vec3(0.72,0.77,0.78), e_ground.y * far);
}

// A broad band of top light, a narrow rim of warm sky and an inky edge.
// Finish 1 is blued steel or brass, 2 wood, 3 unshaded, 4 plumage.
vec3 ink() {
  vec3 n = normalize(facing);
  vec3 v = normalize(-ray);
  float key = dot(n, normalize(vec3(-0.52, 0.81, 0.35)));
  float rim = 1.0 - abs(dot(n,v));
  float light = 0.56 + 0.26 * smoothstep(-0.20,-0.11,key)
               + 0.18 * smoothstep(0.28,0.36,key) + 0.09 * smoothstep(0.83,0.90,key);
  float sun = max(0.0,dot(n,normalize(vec3(0.7,0.4,-0.64))));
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
  }
  c *= vec3(light, light, 0.12+light*0.88);
  c += vec3(0.015,0.025,0.044)*(1.0-light);
  c += gloss * vec3(1,0.93,0.79);
  c += vec3(1.0,0.64,0.25) * smoothstep(0.50,0.80,sun) * smoothstep(0.29,0.60,rim) * 0.54;
  c = mix(c,vec3(0.022,0.044,0.048),smoothstep(0.81,0.94,rim)*0.9);
  return mix(c,vec3(1,0.87,0.57),clamp(flash,0.0,1.0));
}

// Keep the horizon continuous around the dome and across the water.
// The falloff vanishes at both ends, avoiding a wrap on the side seams.
highp float panorama(highp float u) {
  highp float s = 2.0 * u - 1.0;
  return clamp(u + (0.5 * m_params.y * s + m_params.z) * (1.0 - s*s), 0.001, 0.999);
}

void main() {
#if SHADE == 96
  float reach = length(ray);
  color = vec4(mood(ink(), 0.90 * smoothstep(3.6, 13.0, reach)),1);
#elif SHADE == 97
  // Roll the last strip of the painting into the upper sky. The artwork
  // ends at a different elevation at each lake. Never stretch its last row.
  highp float row = m_params.x - uv.y * (0.94 + m_params.w);
  highp float top = max(0.0, 0.19 - row);
  highp float y = max(row, 0.19 / (1.0 + top * 5.26316));
  vec3 sky = texture(u_texture, vec2(panorama(uv.x), y)).rgb;
  vec3 zenith = m_color.rgb * mix(1.0, 0.48, smoothstep(0.70, 1.52, uv.y));
  sky = mix(sky, zenith, smoothstep(0.0, 0.32, top));
  color = vec4(mood(srgb(sky), 0.93 * (1.0 - smoothstep(0.10, 0.62, uv.y))),1);
#elif SHADE == 98
  // Lake ripples are anchored in metres, so leaning or walking changes the view.
  highp vec3 d = normalize(ray);
  highp float t = mod(e_lamp_color.w,1024.0);
  highp float wave = sin(world.z * 6.0 + t * 1.5 + sin(world.x * 2.1 - t))
                   + 0.42 * sin(world.z * 14.0 - world.x * 3.6 - t * 2.2);
  highp float fade = smoothstep(0.015,0.26,-d.y);
  highp float u = panorama(0.5 + 0.5 * d.x / max(0.001,length(d.xz)));
  highp float depth = smoothstep(0.016,0.82,-d.y);
  highp float y = m_params.x + 0.006 + (0.99-m_params.x) * (1.0 - exp(min(0.0, d.y) * 5.5));
  vec2 st = vec2(clamp(u + wave * 0.006 * fade, 0.001,0.999), clamp(y + wave * 0.006 * fade, m_params.x, 0.997));
  vec3 lake = texture(u_texture,st,-0.25).rgb;
  lake = mix(lake, m_color.rgb, depth * 0.78);
  lake *= 1.0 + 0.10 * wave * fade;
  lake += m_emissive.rgb * smoothstep(1.21,1.36,wave) * fade * (0.15 + dot(lake,vec3(0.30,0.49,0.21)));
  color = vec4(mood(srgb(lake), 0.90 * smoothstep(5.0, 22.0, length(ray))),1);
#elif SHADE == 99
  if (gl_FrontFacing) discard;
  color = vec4(mood(vec3(0.025,0.043,0.053), 0.90 * smoothstep(3.6, 13.0, length(ray))),1.0);
#endif
}`;

export function huntProgram(top, views, cameras, blocks) {
  return {
    vertex: `${top}\nprecision highp float;\n${views}\n${cameras}\n${blocks}\n${vertex}`,
    fragment: `${top}\nprecision mediump float;\n${blocks}\n${fragment}`,
  };
}
