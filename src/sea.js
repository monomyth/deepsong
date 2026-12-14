const T = THREE,
  $ = (s) => document.querySelector(s);
const rng = random(901);
const screen3 = $('#ocean'),
  fx = $('#fx'),
  ctx = fx.getContext('2d');
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(35, 1, 0.1, 180),
  dist = 32;
const gl = screen3.getContext('webgl2', {
  alpha: false,
  antialias: true,
  powerPreference: 'high-performance',
});
if (!gl) {
  $('#menu').innerHTML =
    '<h2>WebGL 2 is unavailable</h2><p>Open Deepsong in a browser with hardware acceleration enabled.</p>';
  throw Error('WebGL 2 unavailable');
}
const renderer = new T.WebGLRenderer({ canvas: screen3, context: gl, antialias: true, alpha: false });
let w,
  h,
  W,
  H,
  px,
  portrait,
  dpr,
  time = 0;
const clock = { value: 0 },
  aspect = { value: 1 },
  titleMode = { value: 1 },
  wrath = { value: 0 };
camera.position.z = dist;
function resize() {
  w = innerWidth;
  h = innerHeight;
  portrait = w <= h;
  aspect.value = w / h;
  H = max(18, (19 * h) / w);
  W = (H * w) / h;
  px = h / H;
  dpr = min(2, devicePixelRatio);
  renderer.setPixelRatio(min(dpr, Math.sqrt(2500000 / (w * h))));
  renderer.setSize(w, h, false);
  fx.width = Math.floor(w * dpr);
  fx.height = Math.floor(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  camera.aspect = w / h;
  camera.fov = (360 / Math.PI) * Math.atan((H * 0.5) / dist);
  camera.updateProjectionMatrix();
}
resize();
const vec = (...p) => new T.Vector3(...p);
function put(parent, child, x = 0, y = 0, z = 0) {
  parent.add(child);
  child.position.set(x, y, z);
  return child;
}
function group(parent, ...at) {
  return put(parent, new T.Group(), ...at);
}
function mesh(parent, geo, mat, ...at) {
  return put(parent, new T.Mesh(geo, mat), ...at);
}
function place(obj, x, y, z = 0, s = 1) {
  const k = 1 - z / dist;
  obj.position.set((x - 0.5) * W * k, (0.5 - y) * H * k, z);
  obj.scale.setScalar(s * k);
}
function grid(nx, ny, point) {
  const v = [],
    uv = [],
    idx = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const x = i / nx,
        y = j / ny;
      v.push(...point(x, y));
      uv.push(x, y);
      if (i * j) {
        const q = j * (nx + 1) + i;
        idx.push(q - nx - 2, q - nx - 1, q, q - nx - 2, q, q - 1);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const sphereGeo = new T.SphereGeometry(1, 24, 16),
  boxGeo = new T.BoxGeometry();
function ell(parent, mat, x, y, z, a, b, c, geo = sphereGeo) {
  const m = mesh(parent, geo, mat, x, y, z);
  m.scale.set(a, b, c);
  return m;
}
function box(parent, mat, ...args) {
  return ell(parent, mat, ...args, boxGeo);
}
function basic(color) {
  return new T.MeshBasicMaterial({ color, side: T.DoubleSide });
}
function cylinder(parent, mat, x, y, z, r1, r2, len, rot = 0) {
  const m = mesh(parent, new T.CylinderGeometry(r1, r2, len, 24), mat, x, y, z);
  m.rotation.z = rot;
  return m;
}
// Parallel cross sections around a spatial centerline.
function tube(n, sides, path, radius) {
  let last = vec(0, 0, 1);
  const frames = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      p = vec(...path(t)),
      dir = vec(...path(t + 0.0001))
        .sub(vec(...path(t - 0.0001)))
        .normalize();
    const a = last.clone().cross(dir).normalize(),
      b = dir.clone().cross(a);
    last = b;
    return [p, a, b, radius(t)];
  });
  return grid(sides, n, (u, t) => {
    const [p, a, b, r] = frames[Math.round(t * n)];
    return p
      .clone()
      .addScaledVector(a, r * cos(u * tau))
      .addScaledVector(b, r * sin(u * tau))
      .toArray();
  });
}
const bytes = Uint8Array.from({ length: 256 * 256 * 4 }, () => rng() * 256);
const noiseMap = new T.DataTexture(bytes, 256, 256, T.RGBAFormat);
noiseMap.minFilter = noiseMap.magFilter = T.LinearFilter;
const repeatWrapping = 1000; // The project’s Three.js bundle omits the named constant.
noiseMap.wrapS = noiseMap.wrapT = repeatWrapping;
noiseMap.needsUpdate = true;
const uniforms = {
  uTime: clock,
  uAspect: aspect,
  uTitle: titleMode,
  uWrath: wrath,
  uNoise: { value: noiseMap },
};
const noiseGL = `
uniform float uTime,uAspect,uTitle,uWrath;
uniform sampler2D uNoise;
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  return texture2D(uNoise,(i+f*f*(3.-2.*f)+.5)/256.).r;
}
float clouds(vec2 p){
  mat2 m=mat2(1.68,1.18,-1.18,1.68);
  float n=noise(p)*.51;
  p=m*p;n+=noise(p)*.265;
  p=m*p;n+=noise(p)*.14;
  p=m*p;n+=noise(p)*.06;
  p=m*p;return n+noise(p)*.025;
}
`;
function shader(vert, frag, params = {}, options = {}) {
  return new T.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    uniforms: { ...uniforms, ...params },
    side: T.DoubleSide,
    ...options,
  });
}
const flatVert = `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`;
const ocean = mesh(
  scene,
  new T.PlaneGeometry(2, 2),
  shader(
    flatVert,
    noiseGL +
      `
varying vec2 v;
float cliff(float x){
  return clouds(vec2(x*10.,61.5))*.16+clouds(vec2(x*34.,12.1))*.045;
}
void main(){
  float t=uTime*.19;
  float isTall=1.-step(1.001,uAspect);
  vec2 uv=vec2(v.x,1.-v.y);
  float sunX=mix(.44,.68-.18*isTall,uTitle)+.016*sin(t*.37);
  float d=uv.y*(1.+isTall*.62*uTitle);
  float x=(v.x-sunX)*uAspect*(1.+isTall*.62*uTitle);
  float rr=length(vec2(x,d-.018));
  // Perspective into the underside of a wind-rippled surface.
  float z=1./max(.08,.46-d*.92);
  vec2 q=vec2(x*z,z)*vec2(3.4,5.);
  vec2 flow=vec2(t*.54,-t*.27);
  vec2 warp=vec2(clouds(q*.61+flow),clouds(q*.84-flow+23.));
  float n=clouds(q+warp*1.85+flow);
  float rip=clouds(q*2.6-vec2(n,warp.y)*5.5-flow*1.7);
  float sw=(n*.6+rip*.4);
  float ceiling=(1.-smoothstep(.03,.435,d+.16*(sw-.5)));
  float spark=smoothstep(.47,.69,sw);
  float light=exp(-2.7*abs(x+d*.33)-d*2.72);
  vec3 c=mix(vec3(.029,.33,.485),vec3(.002,.04,.099),smoothstep(-.26,1.03,d));
  c+=vec3(.015,.448,.46)*light;
  c+=vec3(.001,.19,.16)*exp(-2.5*rr);
  float caustic=smoothstep(.87,.997,cos(19.*sw+3.*warp.x));
  c+=ceiling*vec3(.34,.69,.69)*(sw-.53+(.38*spark+.15*caustic)*exp(-1.9*rr));
  c+=ceiling*vec3(.78,.91,.95)*smoothstep(.60,.72,rip)*(.37+exp(-3.*rr));
  // Moving bands of scattered light converge toward the surface.
  float fan=(x+.36*d)/(.30+d);
  float angle=fan+.011*noise(vec2(fan*23.,t));
  float streaks=noise(vec2(angle*9.6+t*.32,t*.46))*.65+
    noise(vec2(angle*28.-t*.36,t*.72))*.39+noise(vec2(angle*87.+t,t))*.16;
  float shafts=(.13+pow(streaks,2.8))*exp(-abs(fan)*1.75-d*1.83);
  c+=vec3(.42,.81,.83)*shafts;
  c+=vec3(.72,.86,.83)*exp(-rr*6.4)*(.48+spark*.76);
  c+=vec3(.92,.95,.87)*exp(-rr*17.)*(.55+sw);
  c*=1.+.09*(clouds(vec2(x,d)*6.+t*.23)-.5);
  float y=v.y;
  float sx=v.x*uAspect;
  float shelf=.20*pow(abs(v.x*2.-1.),2.);
  float mist=cliff(sx*.6+.004*t)+shelf+.02;
  c=mix(c,c*.64+vec3(.0,.011,.021),1.-smoothstep(mist-.002,mist+.003,y));
  float shelf2=cliff(sx+4.+.009*t)+shelf*.81-.057;
  c=mix(c,c*.49,1.-smoothstep(shelf2-.001,shelf2+.002,y));
  float shelf3=cliff(sx*1.7+19.+.017*t)+shelf*.65-.138;
  c=mix(c,vec3(.004,.027,.047),1.-smoothstep(shelf3-.001,shelf3+.001,y));
  c*=1.-.64*pow(abs(uv.x*2.-1.),2.4)*(.68+d*.24);
  c*=1.-.36*smoothstep(.69,1.,uv.y);
  c=mix(c,c*vec3(.52,.7,.91)+vec3(.106,.009,.05)*exp(-length(vec2(uv.x-.83,d-.48))*3.),uWrath);
  c+=.019*(texture2D(uNoise,gl_FragCoord.xy/256.).g-.5);
  gl_FragColor=vec4(c,1.);
}`,
    {},
    { depthWrite: false, depthTest: false },
  ),
);
ocean.frustumCulled = false;
ocean.renderOrder = -1000;

function snow() {
  const g = new T.BufferGeometry(),
    part = [];
  for (let i = 0; i < 1950; i++) part.push(rng(), rng(), rng());
  g.setAttribute('position', new T.Float32BufferAttribute(part, 3));
  const obj = new T.Points(
    g,
    shader(
      `
    uniform float uTime,uAspect; varying float amount,blur;
    void main(){
      float r=position.z;
      vec2 coord=position.xy;
      coord.x+=.012*sin(r*50.+.32*uTime)-uTime*(.002+.011*r)/uAspect;
      coord.y+=.007*cos(r*70.+.25*uTime)+uTime*(.004+.012*r);
      coord=fract(coord);
      blur=smoothstep(.936,1.,r);
      gl_Position=vec4(coord*2.-1.,0.,1.);
      gl_PointSize=(.75+pow(r,3.)*2.15+blur*9.)*min(1.8,1.3/uAspect+.36);
      amount=(.12+.42*pow(sin(r*451.+uTime*.7),4.))*(1.-blur*.65);
    }`,
      `varying float amount,blur;void main(){
      float d=2.*length(gl_PointCoord-.5);
      gl_FragColor=vec4(.54,.95,1.,amount*(1.-smoothstep(.04,1.,d)));}
    `,
      {},
      { transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false },
    ),
  );
  scene.add(obj);
  obj.renderOrder = 40;
  obj.frustumCulled = false;
}
snow();
// School of silver fry, with offset wingbeats and three depth layers.
const shoals = [];
for (let j = 0; j < 4; j++) {
  const geo = new T.BufferGeometry(),
    pts = [];
  for (let i = 0; i < 55; i++) {
    const a = rng() * tau,
      r = rng(),
      x = r * cos(a) * 4.5,
      y = r * sin(a) * 0.84 + 0.36 * sin(x * 0.88),
      sz = 0.055 + rng() * 0.118;
    for (const [u, v] of [
      [1, 0],
      [0, 0.27],
      [-1, 0],
      [1, 0],
      [-1, 0],
      [0, -0.21],
      [-0.75, 0],
      [-1.28, 0.32],
      [-1.24, -0.32],
    ])
      pts.push(x + u * sz, y + v * sz, r);
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  const school = mesh(
    scene,
    geo,
    shader(
      `
    uniform float uTime;void main(){
      vec3 p=position;p.y+=.24*sin(.58*p.x+uTime*1.2+p.z*3.);
      p.x+=.16*cos(uTime*2.+8.*p.z);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
      `void main(){gl_FragColor=vec4(.005,.076,.115,.60);}`,
      {},
      { transparent: true, depthWrite: false },
    ),
  );
  shoals.push(school);
}
function seaLife() {
  shoals.forEach((o, i) => {
    place(
      o,
      ((time * 0.013 + i * 0.395 + 0.36) % 1.62) - 0.31,
      [0.22, 0.72, 0.33, 0.83][i] + 0.035 * sin(time * 0.33 + i),
      -11 - i,
      [0.68, 0.86, 0.54, 1][i],
    );
    o.scale.x *= portrait ? 0.65 : 1;
  });
}
