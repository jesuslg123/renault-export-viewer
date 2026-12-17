# Visor del export de datos de Renault

Explora los datos de tu coche que Renault te entrega cuando pides tu export (RGPD / EU Data Act).
Sueltas el zip y ves trayectos, recorridos, revoluciones, velocidad, avisos y todo lo demás.

**[Abrir el visor](https://jesuslg123.github.io/renault-export-viewer/)** (si no tienes tu export, pulsa «Ver un ejemplo»)

![Captura del visor con datos inventados](docs/captura.png)

*La captura usa datos inventados.*

## Todo se procesa en tu dispositivo

- Tus ficheros no se suben a ningún sitio: los lee tu navegador.
- Sin cuentas, cookies ni analítica. No se guarda nada.
- Puedes comprobarlo: carga la página, desconecta internet y suelta el zip.
- Única excepción, apagada salvo que la actives: el mapa de fondo pide las calles a OpenStreetMap, que entonces ve tu IP,
  las zonas que miras y la dirección de la web. GitHub, que aloja la página, puede registrar la visita.

## Qué muestra

- **Resumen:** km, porcentaje recorrido con el motor térmico parado, cuentakilómetros y todos los recorridos.
- **Alertas:** avisos que aparecen en el export y próximos mantenimientos.
- **Trayectos:** ruta, revoluciones, velocidad y el resto de señales de cada viaje.
- **Todos los datos:** cada señal, con filtro de fechas y descarga en CSV.

## Límites

Probado solo con el export de un Captur híbrido; otro coche puede traer señales distintas. El porcentaje con el motor
parado es una estimación a partir de las revoluciones. Es un único fichero, `index.html`, sin dependencias.

## Pruebas

`node tests/run.mjs` abre la página en Chrome y la comprueba con un export inventado. Necesita Node 22 y Chrome, nada más.
GitHub las pasa también con cada cambio. No subas exports reales al repositorio: llevan el bastidor y tus recorridos.

## Licencia

[PolyForm Noncommercial 1.0.0](LICENSE.md): puedes usarlo, copiarlo, modificarlo y compartirlo **para fines no comerciales**.
No se permite el uso comercial. Si distribuyes copias, incluye la licencia y su aviso de autoría.

## Descargo de responsabilidad

- Proyecto personal, **no oficial**: no está afiliado, patrocinado ni aprobado por Renault. Las marcas son de sus propietarios.
- Se ofrece **tal cual, sin garantías**. El autor no responde de los daños o perjuicios derivados de su uso, en la medida que la ley lo permita.
- Las cifras son estimaciones hechas a partir de tu export y pueden ser erróneas o incompletas.
- No sustituye al cuadro de instrumentos ni al taller: la ausencia de una alerta aquí no significa que el coche esté bien.
- No la uses mientras conduces.
- Tu export contiene datos personales, como tus recorridos. Tú decides con quién lo compartes.
- El mapa de fondo es de OpenStreetMap, con [sus propias condiciones](https://operations.osmfoundation.org/policies/tiles/).
