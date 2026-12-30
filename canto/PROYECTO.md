# canto — contexto del proyecto

App para el equipo de alabanza de HEC. Reemplaza las hojas físicas, las tonalidades fijas y el desorden de carpetas: las canciones se guardan en ChordPro, se transportan de tonalidad, se leen con zoom en el escenario y están organizadas por secciones.

> Este archivo guarda el **estado vigente aprobado** del modelo de datos y del contrato de API. Toda spec que los cambie actualiza este archivo en el mismo PR.

## MVP

| # | Capacidad | Notas |
|---|---|---|
| 1 | Base de datos con unas 5 canciones de ejemplo en ChordPro | seed |
| 2 | Transposición de tonalidad | **en el cliente** (offline); la API solo guarda `originalKey` |
| 3 | Zoom in/out en la vista de lectura | lectura estilo kindle |
| 4 | Canciones seccionadas | las secciones se derivan del ChordPro |
| 5 | PWA básica | instalable, con caché de las canciones ya abiertas (funciona sin wifi en el escenario) |
| 6 | Escritura protegida | lectura pública; para escribir se exige `Authorization: Bearer <ADMIN_TOKEN>` |

**Después del MVP:** combinar canciones por secciones en una sesión, sincronizar con diapositivas, buscador, notas personales por canción, ediciones temporales por sesión y login real con roles.

## Decisiones vigentes

| Tema | Decisión |
|---|---|
| Fuente de verdad del contenido | `songs.chordpro`. Las `sections` se **regeneran** en cada create o update parseando con chordsheetjs. No se editan por separado. |
| Secciones en ChordPro | Directivas estándar (`{start_of_verse: Verso 1}`, `{soc}`, `{start_of_bridge}`…). Los tipos sin directiva estándar usan `{start_of_section: precoro}`, etc. |
| Transposición | `packages/chords`, un wrapper de chordsheetjs compartido entre web y api, con tests Jest. No hay endpoint de transposición. |
| Stack | Fastify + TypeScript, PostgreSQL + **Drizzle**, Joi, Next.js PWA, monorepo con **pnpm + Turborepo**, Docker Compose |
| Auth MVP | Token de admin único desde `.env`. Se reemplaza por login real después del MVP. |

## Modelo de datos (PostgreSQL · Drizzle)

```sql
CREATE TYPE musical_key AS ENUM (
  'C','C#','Db','D','D#','Eb','E','F','F#','Gb','G','G#','Ab','A','A#','Bb','B',
  'Cm','C#m','Dbm','Dm','D#m','Ebm','Em','Fm','F#m','Gbm','Gm','G#m','Abm','Am','A#m','Bbm','Bm'
);

CREATE TYPE section_type AS ENUM (
  'verso','precoro','coro','puente','intro','outro','interludio','tag','instrumental'
);

CREATE TABLE songs (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title         text        NOT NULL,
  artist        text,
  original_key  musical_key NOT NULL,
  chordpro      text        NOT NULL,          -- fuente de verdad
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sections (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  song_id   uuid         NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  type      section_type NOT NULL,
  label     text,                               -- "Verso 2", "Coro final"
  position  integer      NOT NULL,
  content   text         NOT NULL,              -- fragmento ChordPro de la sección
  UNIQUE (song_id, position)
);
```

## Contrato de API

REST con base `/api`. El backend valida con Joi; los tipos TypeScript viven en `packages/shared-types` y se mantienen en paralelo a los schemas Joi (no se generan desde ellos).

| Método | Ruta | Auth | Request | Response |
|---|---|---|---|---|
| GET | `/api/health` | — | — | `200 { status: "ok" }` |
| GET | `/api/songs` | — | — | `200 SongSummary[]` |
| GET | `/api/songs/:id` | — | — | `200 Song` · `404` |
| POST | `/api/songs` | Bearer | `CreateSongInput` | `201 Song` · `400` · `401` |
| PATCH | `/api/songs/:id` | Bearer | `UpdateSongInput` | `200 Song` · `400` · `401` · `404`. Si cambia `chordpro`, las secciones se regeneran. |
| DELETE | `/api/songs/:id` | Bearer | — | `204` · `401` · `404` |

Los errores usan siempre el formato `ApiError`: `400` para validación Joi, `401` si falta el token o es inválido, `404` si no existe, `500` para errores inesperados.

### Tipos (`packages/shared-types/src/song.ts`)

```ts
export enum MusicalKey {
  C = "C", CSharp = "C#", Db = "Db", D = "D", DSharp = "D#", Eb = "Eb", E = "E", F = "F",
  FSharp = "F#", Gb = "Gb", G = "G", GSharp = "G#", Ab = "Ab", A = "A", ASharp = "A#", Bb = "Bb", B = "B",
  Cm = "Cm", CSharpM = "C#m", Dbm = "Dbm", Dm = "Dm", DSharpM = "D#m", Ebm = "Ebm", Em = "Em", Fm = "Fm",
  FSharpM = "F#m", Gbm = "Gbm", Gm = "Gm", GSharpM = "G#m", Abm = "Abm", Am = "Am", ASharpM = "A#m", Bbm = "Bbm", Bm = "Bm",
}

export enum SectionType {
  Verso = "verso", Precoro = "precoro", Coro = "coro", Puente = "puente", Intro = "intro",
  Outro = "outro", Interludio = "interludio", Tag = "tag", Instrumental = "instrumental",
}

export interface CreateSongInput {
  title: string;
  artist?: string;
  originalKey: MusicalKey;
  chordpro: string;
}

export type UpdateSongInput = Partial<CreateSongInput>;

export interface Section {
  id: string;
  songId: string;
  type: SectionType;
  label: string | null;
  position: number;
  content: string;
}

export interface Song {
  id: string;
  title: string;
  artist: string | null;
  originalKey: MusicalKey;
  chordpro: string;
  sections: Section[];
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}

export type SongSummary = Pick<Song, "id" | "title" | "artist" | "originalKey">;

export interface ApiError {
  statusCode: number;
  error: string;
  message: string;
  details?: { field: string; message: string }[];
}
```

## Infraestructura

| Entorno | Rama | Dónde |
|---|---|---|
| Local | cualquiera | Docker Compose en la máquina de cada dev; Postgres con volumen nombrado y la api se conecta por `db:5432` |
| Staging | `release` | VPS (Oracle Cloud ARM, arm64), subdominio de pruebas, stack Compose propio |
| Producción | `main` | misma VPS, dominio principal, stack Compose separado |

Ambos entornos van detrás del mismo reverse proxy, con imágenes **arm64** y `pg_dump` diario por cron fuera del volumen. La VPS es de un amigo: solo se usa para desplegar y no se instalan otros proyectos ahí.
