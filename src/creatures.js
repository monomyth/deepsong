// Sea creatures are assembled once, then reused between waves.
const monsterVert = `
uniform float uTime,variant;varying vec3 N,P,V;varying vec2 U;
void main(){
  P=position;N=normalMatrix*normal;U=uv;
  vec3 p=P;
  float t=uTime+modelMatrix[3].x*.18;
  if(variant==1.){
    float flex=uv.y*uv.y;
    p.x+=flex*.31*sin(4.*t+uv.y*7.+2.*p.z);
    p.y+=flex*.27*cos(3.*t+uv.y*8.+3.*p.x);
    p.z+=flex*.22*cos(2.*t+uv.y*6.);
  }else if(variant==2.){
    p.y+=.37*uv.y*sin(t*4.-uv.y*2.6);
  }else if(variant==3.){
    p.x+=uv.y*.45*cos(2.*t+5.*uv.y+2.*p.z);
    p.y+=uv.y*.22*sin(t+uv.y*6.+p.x);
  }
  vec4 mv=modelViewMatrix*vec4(p,1.);V=-mv.xyz;gl_Position=projectionMatrix*mv;
}`;
const monsterFrag =
  noiseGL +
  `
uniform float variant,kind,flash;
varying vec3 N,P,V;varying vec2 U;
void main(){
  vec3 n=normalize(N),view=normalize(V);if(dot(view,n)<0.)n=-n;
  float fres=pow(1.-max(0.,dot(view,n)),2.);
  float shine=max(0.,dot(n,normalize(vec3(-.65,.7,.15))));
  vec2 loc=vec2(P.x+.6*P.z,P.y-.4*P.z);
  float m=clouds(loc*5.);
  vec3 base=kind==1.?vec3(.49,.11,.34):kind==2.?vec3(.42,.19,.58):vec3(.23,.22,.31);
  vec3 col=vec3(.025,.019,.061)+base*(.21+shine*.76)*(.41+m);
  col+=fres*vec3(.18,.5,.58)*(.49+shine);
  col+=vec3(.24,.42,.47)*pow(shine,6.)*(.3+m);
  vec3 fire=kind==2.?vec3(.98,.21,.65):vec3(1.,.215,.076);
  if(variant==1.||variant==3.){
    float ridges=pow(max(0.,cos(U.x*6.283*3.)),3.);
    float pearls=smoothstep(.55,.93,cos(U.y*92.))*ridges;
    col+=fire*(.3*ridges+.48*pearls)*(.5+.4*sin(uTime*2.-U.y*7.));
  }else{
    float veins=smoothstep(.455,.496,m)*(1.-smoothstep(.496,.526,m));
    col+=fire*.44*veins*smoothstep(.52,.74,noise(loc*3.+uTime*.33));
  }
  col+=vec3(1.,.68,.44)*flash;
  col=mix(col,col*.26+vec3(.002,.021,.044),uTitle);
  gl_FragColor=vec4(col,1.);
}`;
const hot = basic(0xff5c2e),
  pink = basic(0xff4ba6),
  gold = basic(0xffeca6);
const pebble = new T.SphereGeometry(1, 14, 10);
const creatureGeos = new Map();
function shape(key, create) {
  if (!creatureGeos.has(key)) creatureGeos.set(key, create());
  return creatureGeos.get(key);
}
function monster(kind) {
  const root = group(scene),
    flash = { value: 0 },
    boss = kind === 3;
  root.visible = false;
  const skins = [0, 1, 2, 3].map((variant) =>
    shader(monsterVert, monsterFrag, { variant: { value: variant }, kind: { value: kind }, flash }),
  );
  const [skin, tendril, wing, beard] = skins;
  function ball(mat, ...arg) {
    return ell(root, mat, ...arg, pebble);
  }
  function strand(id, mat, path, radius, n = boss ? 44 : 20) {
    return mesh(
      root,
      shape(kind + '-' + id, () => tube(n, boss ? 10 : 7, path, radius)),
      mat,
    );
  }
  function eyes(side, x, y, z, r) {
    const angle = side * 0.32;
    ball(black, x, y, z, r * 1.29, r * 0.69, r * 0.49).rotation.z = angle;
    ball(kind === 2 ? pink : hot, x, y, z + 0.23 * r, r, 0.46 * r, 0.35 * r).rotation.z = angle;
    ball(gold, x, y, z + 0.49 * r, r * 0.6, 0.24 * r, 0.17 * r).rotation.z = angle;
    const glow = halo(root, x, y, z + r * 0.74, r * 7, kind === 2 ? 0xff1286 : 0xff3313, 1.15);
    if (boss) glow.userData.eye = true;
  }
  if (kind === 1) {
    // Swarmers, with recurved mantles and streaming arms.
    ball(skin, 0, 0.12, 0, 0.61, 0.65, 0.51);
    ball(skin, 0.15, 0.52, -0.04, 0.42, 0.48, 0.38).rotation.z = -0.42;
    for (let i = -3; i <= 3; i++) {
      strand(
        'arm' + i,
        tendril,
        (t) => [
          i * 0.133 + t * (0.32 + 0.1 * i) + 0.17 * t * sin(6 * t + i),
          -0.21 - (1.1 - 0.11 * abs(i)) * t,
          0.27 * cos(i * 1.8) + 0.13 * sin(5 * t + i),
        ],
        (t) => 0.107 * pow(1 - t, 0.76),
      );
    }
    for (const s of [-1, 1]) {
      eyes(s, 0.239 * s, 0.055, 0.42, 0.18);
      strand(
        'ear' + s,
        skin,
        (t) => [s * (0.35 + 0.48 * t), 0.33 + 0.4 * t * t, -0.1],
        (t) => 0.185 * (1 - t),
      );
    }
  } else if (kind === 2) {
    ball(skin, 0, 0, 0, 0.57, 0.4, 0.71);
    for (const s of [-1, 1]) {
      mesh(
        root,
        shape('ray' + s, () =>
          grid(20, 30, (u, t) => [
            s * (0.18 + t * 1.48),
            0.24 * sin(t * 6) - 0.31 * t + 0.095 * sin(u * Math.PI),
            (0.53 - u * 1.23) * (1 - t) - 0.56 * t - 0.36 * t * t,
          ]),
        ),
        wing,
      );
      eyes(s, s * 0.235, 0.013, 0.586, 0.162);
      strand(
        'barb' + s,
        tendril,
        (t) => [s * (0.34 + 0.46 * t), 0.13 * sin(t * 6), 0.28 + 1.19 * t],
        (t) => 0.072 * (1 - t),
      );
    }
    strand(
      'tail',
      tendril,
      (t) => [0.25 * sin(t * 7), 0.18 * sin(t * 4), -0.46 - 2.43 * t],
      (t) => 0.16 * (1 - t),
    );
  } else {
    // The sleeper. A ribbed, swept wing on each side of the mantle.
    ell(root, skin, 0, -0.82, -0.55, 1.52, 1.62, 0.85);
    ell(root, skin, 0, 0.69, 0.07, 1.05, 1.28, 0.96);
    ell(root, skin, 0, 0.07, 0.39, 0.96, 0.77, 0.86);
    for (const s of [-1, 1]) {
      const bat = (u, t) => [
        s * (0.51 + t * 2.45),
        -0.12 + 1.72 * sin(2.1 * t) - u * (2 - 0.82 * t) * (1 - 0.12 * abs(sin(Math.PI * 4 * t))),
        -0.83 - 0.33 * t + u * 0.13,
      ];
      mesh(root, grid(22, 68, bat), skin);
      strand(
        'w' + s,
        skin,
        (t) => bat(0, t),
        (t) => 0.18 * (1 - t) + 0.012,
      );
      for (let i = 1; i <= 4; i++)
        strand(
          'rib' + s + i,
          skin,
          (t) => bat(t, 0.21 + t * (i / 4 - 0.21)),
          (t) => 0.074 * (1 - t) + 0.012,
        );
      ell(root, skin, s * 0.83, 0.53, 0.33, 0.37, 0.77, 0.58).rotation.z = -0.5 * s;
      ell(root, skin, s * 0.54, 0.49, 0.86, 0.65, 0.246, 0.31).rotation.z = 0.34 * s;
      eyes(s, s * 0.48, 0.265, 1.084, 0.283);
      for (let j = 0; j < 4; j++) {
        strand(
          'crown' + s + j,
          skin,
          (t) => [
            s * (0.27 + j * 0.23 + (0.49 + j * 0.12) * t),
            1.39 - 0.2 * j + 0.67 * t - 0.28 * sin(t * 3),
            -0.12 - 0.69 * t,
          ],
          (t) => 0.21 * pow(1 - t, 0.8),
        );
      }
      for (let j = 0; j < 3; j++) {
        strand(
          'reach' + s + j,
          tendril,
          (t) => [
            s * (1.01 + (1.9 + 0.27 * j) * sin(t * (2.37 - 0.21 * j)) - 0.36 * sin(7 * t)),
            -1 - 0.47 * j + (0.48 + j * 0.39) * cos(t * 6) + t * (1.65 - j * 0.79),
            0.02 + 0.27 * j + t * 0.73,
          ],
          (t) => 0.298 * pow(1 - t, 0.73),
        );
      }
      for (let i = 0; i < 5; i++) {
        strand(
          'face' + s + i,
          beard,
          (t) => [
            s * (0.08 + 0.166 * i + (0.08 + i * 0.16) * t + 0.18 * sin(8 * t + i * 0.69) * t),
            0.18 - 0.052 * i - (2.3 - i * 0.21) * t + 0.32 * t * sin(t * 6 + i),
            1.014 + 0.19 * sin(5 * t + i) + 0.33 * t - 0.14 * i,
          ],
          (t) => (0.154 + i * 0.01) * pow(1 - t, 0.63),
        );
      }
    }
  }
  return { root, flash, kind };
}
const pool = [[], [], [], [monster(3)]];
function takeModel(kind) {
  const model = pool[kind].find((m) => !m.root.visible);
  if (model) return model;
  const fresh = monster(kind);
  pool[kind].push(fresh);
  return fresh;
}
const hull = steel(0x304758),
  paint = steel(0xc9d4cc),
  rust = steel(0xbe532b),
  stripe = basic(0xffb450);
function vessel(sub) {
  const root = group(scene);
  if (sub) {
    ell(root, hull, 0, 0, 0, 1.61, 0.379, 0.399);
    ell(root, brass, 0.26, 0.052, 0, 1.33, 0.361, 0.411);
    box(root, hull, -0.27, 0.4, 0, 0.48, 0.43, 0.31);
    box(root, black, -0.23, 0.537, 0, 0.52, 0.104, 0.33);
    cylinder(root, alloy, -0.34, 0.74, 0, 0.04, 0.048, 0.34);
    box(root, black, -0.26, 0.91, 0, 0.24, 0.066, 0.067);
    box(root, alloy, -1.31, 0, 0, 0.22, 1.14, 0.056).rotation.z = 0.24;
    box(root, alloy, -1.33, 0, 0, 0.3, 0.06, 1.21);
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.359 + 0.22,
        z = sqrt(1 - (x - 0.26) ** 2 / 1.33 ** 2) * 0.4;
      ell(root, black, x, 0.092, z, 0.119, 0.122, 0.049);
      ell(root, amber, x, 0.092, z + 0.028, 0.081, 0.082, 0.039);
    }
    ell(root, white, 1.532, 0, 0.094, 0.095, 0.123, 0.104);
    halo(root, 1.62, 0, 0.2, 1.6, 0xffbd5b, 1.4);
  } else {
    const planks = (u, v) => {
      const a = u * tau,
        depth = pow(v, 0.65);
      return [
        cos(a) * (1.85 - 0.51 * depth),
        0.29 - 0.79 * v + 0.18 * max(0, cos(a)) ** 5,
        sin(a) * 0.48 * (1 - 0.57 * v),
      ];
    };
    mesh(
      root,
      grid(48, 14, (u, v) => planks(u, v * 0.66)),
      hull,
    );
    mesh(
      root,
      grid(48, 8, (u, v) => planks(u, 0.66 + v * 0.34)),
      rust,
    );
    ell(root, rust, 0, -0.494, 0, 1.37, 0.054, 0.213);
    for (let i = 0; i < 6; i++) {
      const x = -1.07 + i * 0.374;
      ell(root, black, x, 0.032, 0.397 * sqrt(1 - (x / 1.68) ** 2), 0.046, 0.047, 0.023, pebble);
    }
    box(root, paint, 1.045, 0.53, 0, 1.04, 0.024, 0.042);
    for (let i = 0; i < 4; i++) box(root, paint, 0.583 + i * 0.31, 0.447, 0, 0.021, 0.18, 0.025);
    box(root, rust, -0.051, 1.325, 0, 0.39, 0.16, 0.026);
    box(root, paint, -0.12, 0.292, 0, 3.28, 0.116, 0.72);
    box(root, rust, -0.19, 0.195, 0.416, 2.75, 0.123, 0.063);
    box(root, paint, -0.15, 0.58, 0, 1.33, 0.49, 0.62);
    box(root, hull, -0.12, 0.67, 0, 1.45, 0.22, 0.67);
    box(root, paint, -0.12, 0.865, 0, 1.57, 0.16, 0.76);
    box(root, rust, -0.62, 1.02, 0, 0.29, 0.33, 0.4);
    box(root, alloy, 0.146, 1.25, 0, 0.047, 0.85, 0.04);
    box(root, alloy, 0.146, 1.47, 0, 0.54, 0.03, 0.035);
    for (let i = -2; i <= 2; i++) box(root, amber, i * 0.26 - 0.12, 0.68, 0.343, 0.191, 0.138, 0.031);
    ell(root, ruby, 0.144, 1.67, 0, 0.063, 0.08, 0.063);
    halo(root, 0.15, 1.67, 0, 0.51, 0xff7733, 0.97);
    halo(root, 0, 0.66, 0.5, 1.7, 0xffaf44, 0.69);
  }
  return root;
}
const boats = [vessel(false), vessel(false), vessel(true), vessel(true)];
