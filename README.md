# Visor del export de datos de Renault

Explora los datos de tu coche que Renault te entrega cuando pides tu export (RGPD / EU Data Act).
Sueltas el zip y ves trayectos, recorridos, revoluciones, velocidad, avisos y todo lo demás.

**[Abrir el visor](https://jesuslg123.github.io/renault-export-viewer/)**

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

Proyecto personal, no oficial y sin relación con Renault.
