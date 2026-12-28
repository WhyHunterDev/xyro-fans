// Puente seguro entre la ventana y el proceso principal.
const { contextBridge, ipcRenderer } = require("electron");

const escuchar = (canal) => (fn) => {
  const h = (_e, d) => fn(d);
  ipcRenderer.on(canal, h);
  return () => ipcRenderer.removeListener(canal, h);
};

contextBridge.exposeInMainWorld("xyro", {
  estado: () => ipcRenderer.invoke("estado"),
  vincular: (codigo) => ipcRenderer.invoke("vincular", codigo),
  desvincular: () => ipcRenderer.invoke("desvincular"),
  refrescar: () => ipcRenderer.invoke("refrescar"),
  conectar: (plataforma, canal) => ipcRenderer.invoke("conectar", plataforma, canal),
  desconectar: (plataforma) => ipcRenderer.invoke("desconectar", plataforma),
  accion: (a, d) => ipcRenderer.invoke("accion", a, d),
  refrescarPanel: () => ipcRenderer.invoke("refrescarPanel"),
  modCfg: (cambios) => ipcRenderer.invoke("modCfg", cambios),
  botConectar: (p) => ipcRenderer.invoke("botConectar", p),
  botQuitar: (p) => ipcRenderer.invoke("botQuitar", p),
  botProbar: (p) => ipcRenderer.invoke("botProbar", p),
  alertasCfg: (ev, cambios) => ipcRenderer.invoke("alertasCfg", ev, cambios),
  elegirSonido: () => ipcRenderer.invoke("elegirSonido"),
  probarAlertaEv: (ev) => ipcRenderer.invoke("probarAlertaEv", ev),
  vozCfg: (cambios) => ipcRenderer.invoke("vozCfg", cambios),
  overlayCfg: (id, cambios, guardar) => ipcRenderer.invoke("overlayCfg", id, cambios, guardar),
  guardarEscena: (e, guardar) => ipcRenderer.invoke("guardarEscena", e, guardar),
  borrarEscena: (id) => ipcRenderer.invoke("borrarEscena", id),
  elegirImagen: () => ipcRenderer.invoke("elegirImagen"),
  abrirDatos: () => ipcRenderer.invoke("abrirDatos"),
  verificar: (plataforma, canal) => ipcRenderer.invoke("verificar", plataforma, canal),
  buscarActualizacion: () => ipcRenderer.invoke("buscarActualizacion"),
  novedades: () => ipcRenderer.invoke("novedades"),
  ajuste: (k, v) => ipcRenderer.invoke("ajuste", k, v),
  abrir: (url) => ipcRenderer.invoke("abrir", url),
  copiar: (txt) => ipcRenderer.invoke("copiar", txt),
  instalar: () => ipcRenderer.invoke("instalar"),
  probarAlerta: () => ipcRenderer.invoke("probarAlerta"),
  entrarGoogle: () => ipcRenderer.invoke("entrarGoogle"),
  cancelarLogin: () => ipcRenderer.invoke("cancelarLogin"),
  slugLibre: (slug) => ipcRenderer.invoke("slugLibre", slug),
  elegirFoto: () => ipcRenderer.invoke("elegirFoto"),
  crearComunidad: (d) => ipcRenderer.invoke("crearComunidad", d),
  elegirCarta: () => ipcRenderer.invoke("elegirCarta"),
  juego: (a, d) => ipcRenderer.invoke("juego", a, d),
  guia: (k, v) => ipcRenderer.invoke("guia", k, v),
  vault: (a, d) => ipcRenderer.invoke("vault", a, d),
  on: {
    estado: escuchar("estado"),
    datos: escuchar("datos"),
    conector: escuchar("conector"),
    feed: escuchar("feed"),
    puntos: escuchar("puntos"),
    contadores: escuchar("contadores"),
    aviso: escuchar("aviso"),
    cuenta: escuchar("cuenta"),
    panel: escuchar("panel"),
    bot: escuchar("bot"),
    carta: escuchar("carta"),
    juego: escuchar("juego"),
    guia: escuchar("guia"),
  },
});
