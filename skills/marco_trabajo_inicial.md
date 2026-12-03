# Guía de Trabajo para Agentes de IA — Taller Automotriz

Este documento define las reglas comunes que debe seguir el agente de IA (como Antigravity en VS Code) para **Dylan** y **Brahyam** durante el desarrollo del proyecto del **Sistema de Gestión Administrativa para Taller Automotriz**[cite: 3].

## 1. Contexto y alcance del sistema
El sistema gestiona un taller automotriz y la consulta del cliente a través de una API backend y un panel administrativo / cliente[cite: 3, 4]:
* **Módulo del Taller / Administración:** registro de ingreso de vehículos, historial y trabajos previos en otros talleres, asignación de personal, actualización de etapas del trabajo (por ejemplo: en diagnóstico, esperando piezas, reparando, finalizado) y presupuestos detallados (repuestos y mano de obra)[cite: 3, 4].
* **Módulo del Cliente:** consulta del estatus del vehículo y tiempo estimado de entrega mediante placa o código asignado[cite: 4].
* **Alertas automáticas:** notificaciones clave para el cliente (por ejemplo, presupuesto listo para aprobar, pieza necesaria o vehículo listo para retirar)[cite: 4].
* **Roles y permisos:** distinguir claramente qué puede hacer cada rol (autenticación y autorización por rol/permiso) y bloquear accesos no autorizados[cite: 1].

## 2. Stack y arquitectura acordada
* **Runtime y framework:** Node.js + Express[cite: 1, 5].
* **Base de datos:** PostgreSQL.
* **Estructura de carpetas:** respetar la organización acordada por capas/responsabilidades:
  * `src/config`: configuración de entorno y conexión a base de datos[cite: 5].
  * `src/routes`: definición de *endpoints* (ej. `/api/v1/...`)[cite: 1, 5].
  * `src/middleware`: validación de datos, verificación de JWT, control de roles/permisos y manejo de errores[cite: 1, 5].
  * `src/controllers`: manejo de `req` y `res`, invocación de servicios y respuestas HTTP[cite: 5].
  * `src/services`: lógica de negocio y operaciones/consultas de datos[cite: 5].
  * `src/models`: modelos o esquemas de datos[cite: 5].
  * `src/utils`: funciones auxiliares reutilizables (ej. *hashing* de contraseñas, *helpers*)[cite: 1, 5].
  * `uploads`: archivos adjuntos si aplican[cite: 5].
  * `server.js` (o `src/server.js`), `package.json`, `.env` (nunca versionar secretos) y `.gitignore`[cite: 5].

## 3. Convenciones de código, API y seguridad
* **Mantener la consistencia:** antes de crear nuevos campos, rutas o nombres de propiedades, revisar los ya existentes en el repositorio para no introducir sinónimos ni cambiar contratos acordados sin avisar.
* **Validación y respuestas claras:** validar entradas antes de operar con la base de datos y devolver respuestas JSON coherentes con códigos de estado HTTP apropiados[cite: 1].
* **Seguridad básica:** nunca almacenar contraseñas en texto plano (usar *hashing* con librería adecuada como `bcrypt`), proteger rutas privadas con autenticación (JWT) y validar autorización por rol mediante *middlewares*[cite: 1].
* **Cero secretos en código:** no escribir credenciales reales, *tokens* ni *connection strings* hardcodeados; usar variables de entorno (`.env`)[cite: 5].

## 4. Flujo en equipo y límites de edición
* **Cambios acotados al ticket/rama:** trabajar únicamente en la funcionalidad o módulo correspondiente a la rama activa; evitar refactorizaciones masivas o cambios no pedidos en archivos compartidos.
* **No modificar contratos ajenos sin aviso:** si un cambio requiere alterar un *endpoint*, formato JSON o esquema ya consumido por el otro compañero, señalarlo explícitamente antes de aplicarlo.
* **Explicar decisiones clave:** al proponer o generar código, indicar brevemente qué archivos se tocan, qué lógica se agrega y cómo probar el *endpoint* (por ejemplo, en Postman)[cite: 1].