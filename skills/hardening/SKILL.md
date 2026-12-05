---
name: hardening
description: "Use when the user asks for hardening, a security or privacy audit of the product, or aligning it with SOC 2, ISO 27001 or ISO 27701: audits by zones with read-only subagents, checks every finding by hand, gives the list by severity, the user decides, and the chosen fixes go to spec and tickets. NOT a quick scan of a diff (that is `security-scan`), NOT secure-coding rules while writing code (that is `secure-coding`)."
tags: [security, hardening, soc2, iso27001, iso27701, privacy, audit]
recommends: [to-spec, to-tickets, write-adr, implement-spec]
profiles: [minimal, core, ui, full]
origin: damiangil
---

# Hardening

Proceso de cinco pasos: alcance, auditoría, comprobación, lista y decisión, y arreglo. El usuario dicta por voz y quiere frases cortas y sin jerga. Cada decisión es suya; la gravedad y el arreglo son propuestas.

## 1. Alcance

Pregunta todo de una vez, con opciones:

- **Normas.** El dictado deforma los números («ISO 27101» era 27701). Confirma cuáles son.
- **Qué cubre.** Solo el producto (código, base, accesos, secretos, registros, dependencias, contenedores, CI) o también las políticas de empresa.
- **Plataformas.** Enséñale las que delata el repo (Vercel, Supabase, GitHub, el servidor…), cada una con su pista, y pregunta cuáles faltan o ya no se usan.
- **Qué entregar.** Auditar y luego arreglar lo que elija (recomendado), solo auditar, o arreglarlo todo.

**Hecho cuando** las cuatro respuestas son del usuario.

## 2. Auditoría en tres zonas

Lee primero el documento de estado del proyecto (el que diga su `AGENTS.md` o `CLAUDE.md`): manda sobre lo que encuentren los agentes. Lanza **tres subagentes en paralelo, solo de lectura**, uno por zona, con el encargo de [`zonas.md`](zonas.md). Mientras trabajan, crea un worktree para el informe si otra sesión usa la carpeta.

**Hecho cuando** las tres zonas han devuelto sus hallazgos con evidencia `fichero:línea`.

## 3. Comprobación a mano

Un agente auditor se equivoca con el mismo aplomo con que acierta. Abre tú el código de **cada hallazgo alto o crítico y de cada medio**, y contrasta cada uno con el estado del proyecto. Ejemplo real: un agente dio por vivas dos tablas que una migración ya había borrado.

Si el arnés lo permite, lanza además un agente nuevo, mejor con otro modelo, con un solo encargo: demostrar que el hallazgo es falso. Comparten menos puntos ciegos.

- Se confirma: márcalo con ✔ en el informe. Nombra quién puede provocarlo y qué control falla.
- Falta un dato: escribe **el dato exacto** que falta y cómo verlo sin riesgo (una prueba en local, una pantalla de la consola). No le pongas gravedad todavía.
- No se sostiene: corrígelo o quítalo, y dile al usuario qué cambió.
- El mismo fallo en dos zonas: une los hallazgos en uno.

La gravedad nunca pasa del daño que has visto. Un refuerzo que no evita ningún daño visible (una cabecera que falta, un segundo control detrás de uno que ya aguanta) va a «Refuerzos», sin gravedad.

**Hecho cuando** cada hallazgo medio o superior está confirmado, corregido o quitado.

## 4. Informe y lista

Escribe el informe en la wiki o en `docs/` del proyecto (por ejemplo, `docs/wiki/seguridad/auditoria-hardening.md`, o con fecha si ya existe) y enlázalo desde su índice. Lleva lo siguiente:

- resumen;
- hallazgos por gravedad, cada uno con controles, evidencia, escenario y arreglo;
- «Refuerzos», «Bien hecho» y «No aplica todavía»;
- «No revisado», con el motivo: la zona, la plataforma sin acceso o el escáner que no corrió. Lo que no se revisó nunca cuenta como limpio;
- inventario de datos personales.

Hasta que estén arreglados, el informe es un mapa para un atacante. Si el repo es público, escríbelo antes en una carpeta ignorada por git (compruébalo con `git check-ignore`) y llévalo a la wiki cuando cierren los arreglos.

Al usuario dale **la lista entera, numerada, de más a menos grave**, cada hallazgo en una o dos frases llanas: qué pasa y qué podría hacer alguien con ello. Que la conteste a su manera, punto por punto. Si un punto no se entiende, explica qué programa es y cómo pasa, con una imagen cotidiana.

**Hecho cuando** el usuario ha respondido a cada número o lo ha dejado expresamente para después.

## 5. Decisión y arreglo

Dale a cada número un destino y escríbelo en «Decisión del usuario», con fecha, en el informe:

| Destino | Qué haces |
|---|---|
| Se arregla | Entra en la tanda de arreglos |
| Anotado | Una fila en el roadmap del proyecto con «Anotado, sin preocupar por ahora» |
| Pendiente que ya existía | Busca su ticket abierto (`gh issue list --search`); si no lo hay, créalo y enlázalo en el roadmap |
| Aceptado o descartado | Una línea con su razón |

La tanda de arreglos sigue la cadena del proyecto, en una rama aparte:

1. Spec y tickets (`to-spec` y `to-tickets`), con un ticket por arreglo independiente.
2. Un ADR (`write-adr`) para lo difícil de revertir, como los roles de la base.
3. Desarrollo con agentes en paralelo (`implement-spec`). Cada arreglo lleva su prueba, que falla antes del arreglo y pasa después.
4. Cada arreglo lleva escrita su vuelta atrás. Al aplicarlo, repite la comprobación que lo encontró: tiene que pasar. Si es de una plataforma, guarda antes la configuración actual, pide un permiso de escritura solo para ese cambio y comprueba después que el servicio responde. Si algo se rompe, vuelve atrás y dilo.

La PR queda sin fusionar.

**Hecho cuando** cada número tiene su destino escrito y la tanda está en tickets.
