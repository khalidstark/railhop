// GLSL for the globe (from the almatafi orbit scene: Earth, clouds, atmosphere, stars; its
// fire and swath layers are not used). Everything outputs linear light; the OutputPass
// tone-maps (ACES) and converts to sRGB, and the bloom pass picks up anything bright.

export const earthVert = /* glsl */ `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vP;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const earthFrag = /* glsl */ `
uniform sampler2D uDay;
uniform sampler2D uNight;
uniform sampler2D uClouds;
uniform sampler2D uWater;
uniform vec3 uSun;
uniform float uCloudShift;
uniform float uRim;     // inner atmosphere strength: full from afar, faint up close
varying vec2 vUv;
varying vec3 vN;
varying vec3 vP;

void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vP);
  float ndl = dot(N, uSun);
  float day = smoothstep(-0.10, 0.20, ndl);

  vec3 albedo = texture2D(uDay, vUv).rgb;
  float water = texture2D(uWater, vUv).r;
  // Blue Marble NG oceans are near black: lift them into a deep, slightly teal blue.
  albedo = mix(albedo, albedo * vec3(0.7, 0.9, 1.15) + vec3(0.004, 0.018, 0.04), water);

  float shadow = texture2D(uClouds, vUv + vec2(uCloudShift - 0.0012, 0.0008)).r;
  vec3 col = albedo * (max(ndl, 0.0) * 1.05 + 0.004) * (1.0 - shadow * 0.35);

  // Sun glint on water, warmer near the terminator.
  vec3 H = normalize(uSun + V);
  float glint = pow(max(dot(N, H), 0.0), 160.0) * smoothstep(0.6, 1.0, water) * day;
  col += mix(vec3(1.0, 0.55, 0.25), vec3(1.0, 0.92, 0.8), smoothstep(0.0, 0.5, ndl)) * glint * 0.7;

  // City lights on the night side, warm like the brand amber.
  float lights = texture2D(uNight, vUv).r;
  col += vec3(1.0, 0.72, 0.36) * pow(lights, 2.2) * 0.16 * (1.0 - day);

  // A warm band along the terminator, then the atmosphere's inner rim.
  float term = exp(-pow(ndl / 0.08, 2.0));
  col += vec3(0.9, 0.32, 0.08) * term * 0.035;
  // Clamped: dot(N, V) can round a hair above 1 facing the camera, and pow() of a negative
  // base is NaN on some GPUs, which the bloom then spreads into a black frame.
  float fres = pow(clamp(1.0 - dot(N, V), 0.0, 1.0), 2.6);
  vec3 atm = mix(vec3(1.0, 0.42, 0.16), vec3(0.32, 0.62, 1.0), smoothstep(-0.05, 0.35, ndl));
  col += atm * fres * smoothstep(-0.25, 0.3, ndl) * 0.85 * uRim;

  gl_FragColor = vec4(col, 1.0);
}`;

export const cloudFrag = /* glsl */ `
uniform sampler2D uClouds;
uniform vec3 uSun;
uniform float uCloudShift;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vP;
void main() {
  vec3 N = normalize(vN);
  float ndl = dot(N, uSun);
  float c = texture2D(uClouds, vUv + vec2(uCloudShift, 0.0)).r;
  c = smoothstep(0.08, 0.9, c);
  vec3 lit = vec3(1.0, 0.98, 0.95) * (max(ndl, 0.0) * 0.95 + 0.006);
  // Sunset tint on the clouds near the terminator.
  lit = mix(lit, vec3(1.0, 0.5, 0.25) * 0.6, exp(-pow((ndl - 0.03) / 0.09, 2.0)) * 0.6);
  float day = smoothstep(-0.15, 0.15, ndl);
  gl_FragColor = vec4(lit, c * uOpacity * mix(0.5, 0.9, day));
}`;

export const atmoVert = /* glsl */ `
varying vec3 vN;
varying vec3 vP;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

// Outer halo, drawn on the back faces of a slightly larger sphere.
export const atmoFrag = /* glsl */ `
uniform vec3 uSun;
uniform float uStrength;
varying vec3 vN;
varying vec3 vP;
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vP);
  // Back faces: dot(N, V) is about -0.42 where the ray grazes the planet (r = 1 inside r = 1.1)
  // and 0 at the shell's own edge, so the glow hugs the limb and fades outward.
  float rim = pow(clamp(-dot(N, V) / 0.42, 0.0, 1.0), 3.2);
  float ndl = dot(N, uSun);
  vec3 c = mix(vec3(1.0, 0.38, 0.12), vec3(0.3, 0.6, 1.0), smoothstep(-0.1, 0.4, ndl));
  float lit = smoothstep(-0.35, 0.25, ndl);
  gl_FragColor = vec4(c * rim * lit * uStrength, 1.0);
}`;

export const starVert = /* glsl */ `
attribute float aSize;
attribute float aSeed;
uniform float uTime;
uniform float uPx;
varying float vA;
void main() {
  vA = 0.55 + 0.45 * sin(uTime * (0.6 + aSeed * 1.8) + aSeed * 50.0);
  gl_PointSize = aSize * uPx;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
}`;

export const starFrag = /* glsl */ `
uniform float uOpacity;
varying float vA;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  if (r > 1.0) discard;
  gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * exp(-r * 5.0) * vA * uOpacity, 1.0);
}`;
