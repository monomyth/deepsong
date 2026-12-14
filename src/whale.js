// Local +X points forward. Body rings store station, spine, half height and half beam.
const sections = [
  [-6.9, 0.01, 0.035, 0.1],
  [-6.4, 0.07, 0.2, 0.23],
  [-5.7, 0.09, 0.32, 0.28],
  [-4.75, 0.13, 0.47, 0.37],
  [-3.8, 0.18, 0.67, 0.51],
  [-2.95, 0.21, 0.88, 0.68],
  [-2, 0.2, 1.08, 0.87],
  [-1, 0.14, 1.26, 1.03],
  [0.1, 0.045, 1.4, 1.16],
  [1.3, -0.04, 1.46, 1.23],
  [2.3, -0.07, 1.39, 1.19],
  [3.15, -0.045, 1.24, 1.13],
  [4, 0.025, 1.05, 1.04],
  [4.8, 0.13, 0.825, 0.88],
  [5.4, 0.19, 0.615, 0.63],
  [5.75, 0.23, 0.36, 0.41],
  [5.91, 0.26, 0.015, 0.02],
];
function section(x) {
  const i = max(0, sections.findIndex((a) => a[0] >= x) - 1);
  const a = sections[i],
    b = sections[i + 1],
    p = sections[max(0, i - 1)],
    q = sections[min(i + 2, sections.length - 1)];
  const span = b[0] - a[0],
    t = sat((x - a[0]) / span);
  return [1, 2, 3].map(
    (k) =>
      mix(a[k], b[k], t * t * (3 - 2 * t)) +
      t * (1 - t) * span * (((b[k] - p[k]) * (1 - t)) / (b[0] - p[0]) - ((q[k] - a[k]) * t) / (q[0] - a[0])),
  );
}
const waveTime = { value: 1 };
const creatureVert = `
varying vec3 P,N,V;varying vec2 U;
uniform float beat;
vec3 swim(vec3 p){
  float back=max(0.,-p.x-.35);
  float a=beat-0.55*back;
  p.y+=.032*back*back*sin(a)+.045*back*cos(a*.74);
  p.z+=.009*back*back*cos(.64*a);
  float fin=max(0.,abs(p.z)-1.15)*smoothstep(-3.6,-.3,p.x);
  p.y+=.23*fin*sin(.86*beat+fin*.35);
  return p;
}
void main(){
  U=uv;P=position;
  vec3 p=swim(position);
  vec3 dx=(swim(position+vec3(.01,0,0))-p)*100.;
  vec3 dz=(swim(position+vec3(0,0,.01))-p)*100.;
  vec3 n=normal;
  n.x-=dot(n,dx-vec3(1,0,0));n.z-=dot(n,dz-vec3(0,0,1));
  N=normalMatrix*n;
  vec4 v=modelViewMatrix*vec4(p,1.);V=-v.xyz;
  gl_Position=projectionMatrix*v;
}`;
const skinGL =
  noiseGL +
  `
varying vec3 P,N,V;varying vec2 U;
uniform float part,hurt;
float spots(vec2 p){return texture2D(uNoise,p/256.).r;}
void main(){
  vec3 eye=normalize(V),n=normalize(N);
  if(dot(n,eye)<0.)n=-n;
  vec2 p=vec2(P.x+.46*P.z,P.y+.64*P.z);
  float s=clouds(p*4.2),grit=spots(p*95.),m=clouds(p*15.8);
  float chip=.35*grit+.65*m;
  float wash=smoothstep(.47,.76,chip);
  float ca=clouds(vec2(P.x*.9+.4*P.y,P.z+P.y*.8)+uTime*.16);
  vec3 dark=vec3(.045,.103,.147)+vec3(.092,.143,.17)*(s-.32);
  vec3 pale=vec3(.64,.82,.84)*(.75+.35*m);
  float chin=0.,seam=0.,stripe=1.;
  if(part<.5){
    float angle=(U.y-.5)*6.283185;
    float front=smoothstep(-4.,.34,P.x);
    float limit=.40+front*.73-.24*smoothstep(2.,5.9,P.x);
    float edge=limit-abs(angle)+.78*(s-.48)+.38*(m-.49)+.17*(grit-.5);
    chin=smoothstep(-.03,.025,edge);
    chin=max(chin,smoothstep(-.36,.12,edge)*smoothstep(.52,.66,chip));
    float lip=smoothstep(2.34,2.85,P.x);
    float d=abs(P.y-(-.23+.19*(P.x-2.4)-.019*pow(P.x-3.5,2.)));
    seam=(1.-smoothstep(.01,.044,d))*lip;
    float pleats=angle*(32.+4.*smoothstep(2.,5.,P.x))+.5*s*sin(P.x);
    float grooves=smoothstep(.52,1.,cos(pleats));
    float flutes=smoothstep(-1.6,.95,P.x)*(1.-smoothstep(1.18,1.52,abs(angle)));
    stripe-=.43*grooves*flutes;
    n+=vec3(0.,-.058*sin(pleats)*flutes,0.);
    chin*=1.-.73*lip*smoothstep(-.6,-.15,P.y);
    float temple=length((vec2(P.x,P.y)-vec2(2.53,-.18))*vec2(.74,1.4));
    stripe*=.45+.55*smoothstep(.07,.38,temple);
    float rake=spots(vec2(P.x*1.8,70.*P.y+13.*P.x+7.*P.z));
    dark+=.18*vec3(.79,.92,.96)*smoothstep(.81,.96,rake)*smoothstep(.49,.68,s);
  }else if(part<1.5){
    chin=smoothstep(.18,.69,abs(P.z)-1.31+(s-.5)*1.8+(m-.5)*1.2);
    chin*=.72+.28*smoothstep(.26,.5,chip);
  }else if(part<2.5){
    chin=.72*smoothstep(.46,.6,.36*chip+.48*s+.45*(1.-U.x));
  }else if(part<3.5){chin=.42*smoothstep(.32,.85,chip);}
  vec3 base=mix(dark,pale,chin)*stripe;
  base+=vec3(.4,.58,.6)*wash*(.07+.4*smoothstep(.52,.63,s));
  base+=.065*(grit-.48);base*=1.-.94*seam;
  n=normalize(n+vec3(.045*(grit-.5),.078*(m-.5),0.));
  vec3 L=normalize(vec3(-.38,.91,.13));
  float top=max(0.,n.y),fr=pow(1.-max(0.,dot(n,eye)),2.65);
  float spec=pow(max(0.,dot(n,normalize(eye+L))),19.);
  float web=pow(max(0.,1.-abs(ca-.52)*7.),2.);
  float sun=(.77+.57*ca+.53*web)*max(dot(n,L),0.);
  vec3 rgb=base*(vec3(.31,.5,.63)+sun*vec3(.7,1.14,1.36));
  rgb+=vec3(.11,.39,.46)*spec*(.5+1.24*m)+fr*vec3(.19,.56,.62)*(.29+1.33*top);
  rgb+=vec3(.018,.055,.089)+vec3(.005,.09,.13)*top;
  rgb+=vec3(.15,.76,.93)*exp(-2.*length(P-vec3(1.82,1.6,0.)));
  if(part>.5 && part<2.5)rgb*=vec3(.75,.77,.8);
  rgb=rgb/(1.+max(vec3(0.),rgb-.82)*.7);
  rgb+=vec3(.6,.23,.18)*hurt;
  gl_FragColor=vec4(rgb,1.);
}`;
const pain = { value: 0 };
const skin = (part) => shader(creatureVert, skinGL, { beat: waveTime, part: { value: part }, hurt: pain });
const steel = (color) =>
  new T.MeshStandardMaterial({ color, metalness: 0.33, roughness: 0.44, side: T.DoubleSide });
const black = steel(0x071323),
  alloy = steel(0x536a73),
  brass = steel(0xf4ad55),
  white = basic(0xd9ffff),
  aqua = basic(0x39f7ff);
const amber = basic(0xffce79),
  ruby = basic(0xff492a);
scene.add(new T.HemisphereLight(0xbbebff, 0x264366, 1.8));
put(scene, new T.DirectionalLight(0xdcffff, 3), -3, 6, 2);
put(scene, new T.DirectionalLight(0x3ec5ff, 2.1), 4, 3, -6);
function halo(parent, x, y, z, size, color, power = 1) {
  const mat = shader(
    `varying vec2 v;void main(){
    v=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
    p.xy+=position.xy*length(modelMatrix[0].xyz);
    gl_Position=projectionMatrix*p;
  }`,
    `varying vec2 v;uniform vec3 tint;uniform float strength;
    void main(){float r=length(v);float a=pow(max(0.,1.-r),3.);
    gl_FragColor=vec4(tint,a*strength);}`,
    { tint: { value: new T.Color(color) }, strength: { value: power } },
    { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
  );
  const q = mesh(parent, new T.PlaneGeometry(1, 1), mat, x, y, z);
  q.scale.setScalar(size);
  q.renderOrder = 6;
  return q;
}
function whaleShape(x, a) {
  const [c, r, b] = section(x);
  const chin = sin(a),
    height = -cos(a),
    lip = -0.23 + 0.19 * (x - 2.4) - 0.019 * (x - 3.5) ** 2;
  const y = c + r * height;
  const groove = 0.051 * Math.exp(-((y - lip) ** 2) * 570) * smooth(2.42, 2.87, x);
  const ridge = 0.025 * pow(abs(chin), 2) * smooth(-1, 2, x) * smooth(1.55, 1.1, abs(a)) * cos(a * 34);
  const bump = 0.07 * smooth(2.5, 4.4, x) * smooth(5.9, 5.42, x) * smooth(0.84, 1, height);
  return [x, y + ridge + bump, chin * (b - groove + ridge * 0.6)];
}
function makeWhale() {
  const root = group(scene),
    body = skin(0),
    fin = skin(1),
    fluke = skin(2),
    knobs = skin(3),
    dark = skin(4);
  mesh(
    root,
    grid(238, 184, (u, v) => whaleShape(mix(-6.9, 5.91, u), (v - 0.5) * tau)),
    body,
  );
  mesh(
    root,
    grid(22, 22, (u, v) => {
      const a = u * tau;
      return [-2.65 - 0.41 * v + (0.53 - 0.51 * sqrt(v)) * cos(a), 1.02 + 0.64 * v, 0.13 * sin(a) * (1 - v)];
    }),
    dark,
  );
  for (const side of [-1, 1]) {
    mesh(
      root,
      grid(40, 90, (u, t) => {
        const a = tau * u;
        const x = 1.91 - 1.31 * t - 1.66 * t * t,
          y = -0.35 - 2.78 * t + 0.54 * t * t,
          z = 0.93 + 3.55 * t - 0.77 * t * t;
        const width = (0.27 + 0.31 * sin(Math.PI * t) ** 0.55) * (1 - 0.55 * t * t) * smooth(1, 0.94, t);
        const knuckle = 0.066 * cos(55 * t) * smooth(-0.15, 0.82, cos(a)) * sin(Math.PI * t);
        return [
          x + width * cos(a) + knuckle,
          y + 0.14 * sin(a) * (1 - 0.86 * t) - 0.43 * cos(a) * width,
          side * (z + 0.09 * width * cos(a)),
        ];
      }),
      fin,
    );
    mesh(
      root,
      grid(48, 85, (u, t) => {
        const a = tau * u,
          span = 3.12 * t;
        const lead = -5.36 - 0.68 * t - 1.38 * t * t;
        const trail = -6.79 - 0.66 * sqrt(t) + 0.09 * sin(9 * t) + 0.035 * sin(43 * t);
        const chord = max(0.005, (lead - trail) * 0.5) * (1 - smooth(0.95, 1, t));
        return [
          lead - chord + cos(a) * chord,
          0.09 + 0.24 * t * t + 0.18 * sin(a) * (1 - t * t),
          side * span,
        ];
      }),
      fluke,
    );
    const eye = group(root, 2.53, -0.18, side * 1.188);
    ell(eye, black, 0, 0, 0, 0.176, 0.097, 0.059);
    ell(eye, steel(0xb38241), 0.016, 0.001, side * 0.042, 0.09, 0.075, 0.041);
    ell(eye, basic(0x011420), 0.019, 0.003, side * 0.052, 0.069, 0.069, 0.05);
    ell(eye, white, 0.046, 0.028, side * 0.099, 0.018, 0.017, 0.007);
    ell(eye, aqua, -0.013, 0.044, side * 0.092, 0.012, 0.005, 0.005);
    const bumps = [];
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 10; i++) {
        const x = 3.01 + i * 0.294 + 0.06 * rng();
        if (x > 5.8) continue;
        const p = whaleShape(x, side * (1.81 + row * 0.49 + 0.09 * rng() + 0.14 * smooth(4.6, 5.85, x)));
        const r = 0.036 + rng() * 0.048;
        bumps.push([p, r]);
      }
    const tubercles = grid(9, bumps.length * 7 - 1, (u, v) => {
      const k = Math.round(v * (bumps.length * 7 - 1)),
        [p, r] = bumps[Math.floor(k / 7)];
      const a = u * tau,
        b = ((k % 7) / 6) * Math.PI;
      return [p[0] + 1.36 * r * cos(a) * sin(b), p[1] + r * cos(b), p[2] + r * sin(a) * sin(b)];
    });
    tubercles.setIndex(Array.from(tubercles.index.array).filter((_, i) => Math.floor(i / 54) % 7 !== 6));
    tubercles.computeVertexNormals();
    mesh(root, tubercles, knobs);
  }
  // Two soft saddle straps and the fictional light projector.
  for (const x of [0.03, 1.05]) {
    for (const [d, width, mat] of [
      [0, 0.19, black],
      [-0.073, 0.017, brass],
      [0.073, 0.017, brass],
    ]) {
      mesh(
        root,
        grid(3, 84, (u, v) => {
          const p = whaleShape(x + d + (u - 0.5) * width, (v - 0.5) * tau);
          const lift = mat === black ? 0.017 : 0.026;
          return [p[0], p[1] - cos((v - 0.5) * tau) * lift, p[2] + sin((v - 0.5) * tau) * lift];
        }),
        mat,
      );
    }
    for (const side of [-1, 1]) {
      box(root, alloy, x, 0.42, side * 1.16, 0.25, 0.34, 0.09);
      box(root, aqua, x, 0.42, side * 1.215, 0.095, 0.13, 0.035);
    }
  }
  ell(root, black, 0.57, 1.37, 0, 1.05, 0.24, 0.5);
  cylinder(root, brass, 0.6, 1.51, 0, 0.51, 0.6, 0.12);
  const gun = group(root, 0.6, 1.67, 0),
    barrel = group(gun);
  const arm = cylinder(root, alloy, 0.6, 1.64, 0, 0.115, 0.115, 1);
  arm.rotation.x = Math.PI / 2;
  for (const [x, r, l, mat] of [
    [-0.16, 0.27, 0.95, alloy],
    [-0.65, 0.19, 0.14, brass],
    [0.25, 0.29, 0.15, brass],
    [0.46, 0.2, 0.26, black],
    [1.18, 0.127, 1.47, aqua],
    [0.62, 0.22, 0.14, alloy],
    [1.89, 0.22, 0.19, brass],
    [2.08, 0.187, 0.19, black],
    [2.2, 0.176, 0.074, aqua],
    [2.24, 0.12, 0.06, white],
  ]) {
    cylinder(barrel, mat, x, 0, 0, r, r, l, -Math.PI / 2);
  }
  for (const s of [-1, 1]) {
    box(barrel, alloy, 1.22, s * 0.139, 0, 1.25, 0.061, 0.23);
    box(barrel, aqua, -0.14, 0, s * 0.265, 0.55, 0.052, 0.021);
  }
  halo(barrel, 1.25, 0, 0, 1.75, 0x05daff, 0.87);
  const glow = halo(barrel, 2.33, 0, 0, 1.4, 0x22fcff, 1.32);
  const muzzle = group(barrel, 2.33, 0, 0);
  return { root, gun, barrel, glow, muzzle, arm };
}
const whale = makeWhale();
