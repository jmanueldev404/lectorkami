// Ajusta la etiqueta <base> para resolver rutas en URLs anidadas (404).
const pathParts = window.location.pathname.split("/").filter(Boolean);
const frontendIndex = pathParts.lastIndexOf("frontend");
let appRoot;

if (frontendIndex >= 0) {
  appRoot = `/${pathParts.slice(0, frontendIndex + 1).join("/")}/`;
} else {
  pathParts.pop();
  appRoot = `/${pathParts.length ? `${pathParts.join("/")}/` : ""}`;
}

document.getElementById("appBase").href = appRoot;
