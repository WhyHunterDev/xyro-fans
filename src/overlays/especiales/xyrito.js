// Xyrito, el lobo de la comunidad. Un solo motor para OBS, la app y la web.
// Dibuja la imagen de su etapa con WebGL y la deforma en vivo: respira, parpadea, mueve cabeza, cola y alas.
// El color de la comunidad solo reemplaza lo cian (ojos, runas, bufanda, cristales).
(() => {
  // Puntos de cada imagen (720×720): ojos, cuello, cola y alas
  const ETAPAS = [
    { n: "Cachorro", ojos: [314, 216, 396, 222], ro: [19, 15], cab: [358, 335, 130], cola: [548, 565, 60, 0] },
    { n: "Joven", ojos: [201, 195, 266, 195], ro: [17, 13], cab: [235, 300, 115], cola: [512, 312, 70, 0] },
    { n: "Adulto", ojos: [201, 186, 264, 186], ro: [16, 12], cab: [233, 300, 115], cola: [512, 312, 70, 0] },
    { n: "Alfa", ojos: [201, 186, 264, 186], ro: [16, 12], cab: [233, 290, 112], cola: [512, 312, 70, 0] },
    { n: "Legendario", ojos: [202, 186, 264, 186], ro: [16, 12], cab: [233, 285, 105], cola: [556, 425, 60, 1] },
  ];
  const COLORES = {
    cian: { n: "Cian", h: -1, c: "#22d3ee" },
    violeta: { n: "Violeta", h: 0.75, c: "#a855f7" },
    rosa: { n: "Rosa", h: 0.91, c: "#ff4d9d" },
    fuego: { n: "Fuego", h: 0.035, c: "#ff5a2c" },
    dorado: { n: "Dorado", h: 0.125, c: "#fbbf24" },
    verde: { n: "Verde", h: 0.37, c: "#34d873" },
  };
  const VS = "attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}";
  const FS = `precision highp float;varying vec2 v;uniform sampler2D tx;uniform float t,parp,carga,hue,cabA,colaA,alaA,resp,flash,sueno;
uniform vec4 ojos;uniform vec2 ro;uniform vec3 cab;uniform vec4 cola;
vec2 rot(vec2 p,vec2 c,float a){float s=sin(a),k=cos(a);p-=c;return c+vec2(k*p.x+s*p.y,-s*p.x+k*p.y);}
vec3 hsv(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.);vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-5)),d/(q.x+1e-5),q.x);}
vec3 rgb(vec3 c){vec3 p=abs(fract(c.xxx+vec3(1.,2./3.,1./3.))*6.-3.);return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y);}
vec4 tex(vec2 q){vec2 u=q/720.;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec4(0.);return texture2D(tx,u);}
vec4 ojo(vec4 col,vec2 q,vec2 o){vec2 e=(q-o)/ro;float d=length(e);if(d>1.3)return col;float lin=mix(-1.4,1.05,parp);
 float m=(1.-smoothstep(1.,1.3,d))*(1.-smoothstep(lin-.12,lin+.12,e.y));vec4 piel=tex(vec2(q.x,o.y-ro.y*(1.9+(lin-e.y)*.35)));
 piel.rgb*=mix(1.,.35,smoothstep(.5,.0,abs(e.y-lin))*smoothstep(.1,.6,parp));return mix(col,piel,m*step(.02,parp));}
void main(){vec2 p=v*720.;vec2 q=p;
 q.y=660.-(660.-q.y)/(1.+resp*.012);
 float pecho=exp(-pow((p.y-470.)/120.,2.));q.x=360.+(q.x-360.)/(1.+resp*.008*pecho);
 float wc=smoothstep(cab.y+25.,cab.y-95.,p.y)*(1.-smoothstep(cab.z,cab.z+55.,abs(p.x-cab.x)));
 q=rot(q,cab.xy,cabA*wc);
 float wt=smoothstep(cola.x-10.,cola.x+cola.z*1.6,p.x)*mix(1.,smoothstep(275.,330.,p.y),cola.w)*(1.-smoothstep(cola.y+30.,cola.y+110.,p.y));
 q=rot(q,cola.xy,colaA*wt);
 if(cola.w>.5){float wd=smoothstep(365.,520.,p.x)*(1.-smoothstep(255.,325.,p.y));q=rot(q,vec2(385.,300.),alaA*wd);
  float wi=(1.-smoothstep(60.,150.,p.x))*(1.-smoothstep(250.,320.,p.y));q=rot(q,vec2(165.,285.),-alaA*wi);}
 vec4 c=tex(q);c=ojo(c,q,ojos.xy);c=ojo(c,q,ojos.zw);
 float a=c.a;if(a<.004){gl_FragColor=vec4(0.);return;}
 vec3 k=c.rgb/a;vec3 h=hsv(k);
 float m=smoothstep(.41,.46,h.x)*(1.-smoothstep(.62,.68,h.x))*smoothstep(.16,.34,h.y);
 float pulso=.5+.5*sin(t*2.1-q.y*.012);float brillo=m*smoothstep(.55,.95,h.z);
 if(hue>=0.)k=mix(k,rgb(vec3(hue,min(1.,h.y*1.12),h.z)),m);
 k+=k*brillo*(pulso*.45+carga*1.3)*(1.-sueno*.8);
 k*=1.-sueno*.22;k=mix(k,vec3(1.),flash);
 gl_FragColor=vec4(clamp(k,0.,1.)*a,a);}`;

  function crear(lienzo, base = "") {
    const gl = lienzo.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    const s = { etapa: 0, hue: -1, dormido: false, carga: 0, flash: 0, sueno: 0, salto: 0, aullido: 0, saludo: 0, listo: false };
    const caja = lienzo.parentElement;
    if (!gl) {
      // Sin WebGL: imagen quieta con respiración por CSS
      const img = document.createElement("img");
      img.className = "xy-plano";
      img.alt = "";
      lienzo.replaceWith(img);
      return {
        estado: s,
        etapa: (n) => ((s.etapa = n), (img.src = `${base}xyrito-${n}.webp`), Promise.resolve()),
        color: () => {},
        saltar: () => {},
        aullar: () => {},
        evolucionar: (n) => (img.src = `${base}xyrito-${n}.webp`),
      };
    }
    const sh = (tipo, src) => {
      const o = gl.createShader(tipo);
      gl.shaderSource(o, src);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error("xyrito", gl.getShaderInfoLog(o));
      return o;
    };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(pr, 0, "a");
    gl.vertexAttribPointer(gl.getAttribLocation(pr, "a"), 2, gl.FLOAT, false, 0, 0);
    const u = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(pr, k))) });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

    async function etapa(n) {
      n = Math.min(5, Math.max(1, n | 0));
      if (n === s.etapa) return;
      s.etapa = n;
      const img = new Image();
      img.src = `${base}xyrito-${n}.webp`;
      await img.decode();
      if (s.etapa !== n) return;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      const e = ETAPAS[n - 1];
      gl.uniform4fv(u.ojos, e.ojos);
      gl.uniform2fv(u.ro, e.ro);
      gl.uniform3fv(u.cab, e.cab);
      gl.uniform4fv(u.cola, e.cola);
      s.listo = true;
    }
    let sigParp = 2, parpIni = -1, ant = 0, ultimo = 0;
    const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const paso = 1000 / 40;
    function cuadro(ms) {
      requestAnimationFrame(cuadro);
      if (!s.listo || ms - ultimo < paso - 4) return;
      ultimo = ms;
      const t = quieto ? 0.6 : ms / 1000;
      const dt = Math.min(0.1, t - ant);
      ant = t;
      const baja = (k, v) => (s[k] = Math.max(0, s[k] - dt * v));
      baja("carga", 0.7);
      baja("flash", 1.4);
      baja("salto", 1 / 0.9);
      baja("aullido", 1 / 2.6);
      s.sueno += ((s.dormido ? 1 : 0) - s.sueno) * Math.min(1, dt * 1.6);
      if (t > sigParp && parpIni < 0) parpIni = t;
      let parp = 0;
      if (parpIni >= 0) {
        const x = (t - parpIni) / 0.24;
        parp = x < 1 ? Math.sin(x * Math.PI) : 0;
        if (x >= 1) {
          parpIni = -1;
          sigParp = t + (Math.random() < 0.18 ? 0.18 : 2.2 + Math.random() * 3.2);
        }
      }
      const vel = s.dormido ? 1.1 : 2;
      const au = Math.sin(Math.min(1, s.aullido) * Math.PI);
      parp = Math.max(parp, s.sueno, au * 0.95);
      const feliz = Math.min(1, s.carga);
      gl.uniform1f(u.t, t);
      gl.uniform1f(u.parp, parp);
      gl.uniform1f(u.carga, s.carga);
      gl.uniform1f(u.flash, Math.min(1, s.flash));
      gl.uniform1f(u.hue, s.hue);
      gl.uniform1f(u.sueno, s.sueno);
      gl.uniform1f(u.resp, Math.sin(t * vel) * (1 + s.sueno * 0.8) + feliz * 0.6);
      gl.uniform1f(u.cabA, (Math.sin(t * 0.7) * 0.02 + Math.sin(t * 1.9) * 0.008) * (1 - s.sueno) - s.sueno * 0.07 - au * 0.16 + Math.sin(t * 9) * 0.03 * feliz);
      gl.uniform1f(u.colaA, (Math.sin(t * (2.4 + feliz * 0)) * 0.1 + Math.sin(t * 11) * 0.16 * feliz) * (1 - s.sueno * 0.85));
      gl.uniform1f(u.alaA, Math.sin(t * 1.6) * 0.05 * (1 - s.sueno * 0.7) + Math.sin(t * 8) * 0.12 * feliz + s.sueno * 0.1);
      gl.viewport(0, 0, lienzo.width, lienzo.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // Salto con peso: se agacha, sube y cae
      const x = 1 - s.salto;
      const alto = s.salto > 0 ? Math.sin(Math.min(1, Math.max(0, (x - 0.15) / 0.7)) * Math.PI) : 0;
      const agacha = s.salto > 0 ? (x < 0.15 ? x / 0.15 : x > 0.85 ? (1 - x) / 0.15 : 0) : 0;
      caja.style.transform = `translateY(${-alto * 74}px) scale(${1 + agacha * 0.05},${1 - agacha * 0.08})`;
    }
    requestAnimationFrame(cuadro);
    return {
      estado: s,
      etapa,
      color: (id) => (s.hue = (COLORES[id] || COLORES.cian).h),
      saltar() {
        s.salto = 1;
        s.carga = 1.3;
      },
      aullar() {
        s.aullido = 1;
        s.carga = 2;
      },
      async evolucionar(n) {
        s.aullido = 1;
        s.carga = 3;
        await new Promise((r) => setTimeout(r, 1500));
        s.flash = 2;
        await etapa(n);
        s.salto = 1;
      },
    };
  }
  window.XYRITO = { ETAPAS, COLORES, crear };
})();
