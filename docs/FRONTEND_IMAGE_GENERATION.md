# Frontend handoff: AI image generation update

Backend theke 3ta jinis update hoyeche. Tomader (app) side e ki ki korte hobe ta niche step by step deya ache.

- Base URL: `https://dimond-pay.duckdns.org/api/v1`
- Auth: protita request e `Authorization: Bearer <accessToken>`
- Success response er shape: `{ success, statusCode, message, data }`
- Error response er shape: `{ success: false, message, errorCode?, errorDetails? }`

---

## Tomader ki ki korte hobe (checklist)

1. [ ] `generationId` diye image group koro. Title/timestamp guess kora bad dao.
2. [ ] `generationIndex` diye batch er vitor order thik koro.
3. [ ] List/grid e `thumbnailUrl` dekhao. Full screen / download e `imageUrl` use koro.
4. [ ] Generate response e `partial: true` hole successful image gula dekhao, ar `failed` er jonno ekta chhoto message dekhao.
5. [ ] Error hole `errorCode` dekhe message dekhao (table niche).
6. [ ] Request timeout 120s theke baraty hobe na. Ekhon 4ta image ~30-40s e hoye jabe. Tobe safe thakar jonno 150s rakho.

---

## 1. Generate image

`POST /ai/generate-image`

Request body:

```json
{
  "prompt": "Diamond necklace on black velvet",
  "aspect_ratio": "1:1",
  "number_of_images": 4,
  "saveToDesigns": true,
  "title": "Necklace"
}
```

| Field | Type | Note |
|---|---|---|
| `prompt` | string | required, min 3 char |
| `aspect_ratio` | `"1:1"` / `"16:9"` / `"9:16"` | default `1:1` |
| `number_of_images` | int 1-4 | default 1 |
| `saveToDesigns` | boolean | `true` dile backend nijei design hishebe save kore |
| `title` | string | optional. Multi-image hole `Necklace #1`, `Necklace #2`... |

### Response A: sob image successful (HTTP 201)

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Diamond image generated successfully",
  "data": {
    "status": "completed",
    "partial": false,
    "requested": 4,
    "generationId": "3f1c6a52-9d0e-4d0b-8a57-2b4f1f2c9a10",
    "prompt": "Diamond necklace on black velvet",
    "final_prompt": "Diamond necklace on black velvet",
    "model": "gemini-3-pro-image",
    "images": [
      {
        "index": 1,
        "url": "https://diamond-pay-storage.s3.ap-southeast-2.amazonaws.com/diamond/images/ab12-diamond-image-1.png",
        "thumbnail_url": "https://diamond-pay-storage.s3.ap-southeast-2.amazonaws.com/diamond/images/thumbs/cd34-diamond-image-1-thumb.webp",
        "key": "diamond/images/ab12-diamond-image-1.png",
        "thumbnail_key": "diamond/images/thumbs/cd34-diamond-image-1-thumb.webp",
        "bucket": "diamond-pay-storage",
        "s3_uri": "s3://diamond-pay-storage/diamond/images/ab12-diamond-image-1.png"
      }
    ],
    "failed": [],
    "savedDesigns": [
      {
        "id": "674f0c2a9b1e4a0012a3b4c5",
        "userId": "674e...",
        "title": "Necklace #1",
        "imageUrl": "https://.../diamond/images/ab12-diamond-image-1.png",
        "thumbnailUrl": "https://.../diamond/images/thumbs/cd34-diamond-image-1-thumb.webp",
        "generationId": "3f1c6a52-9d0e-4d0b-8a57-2b4f1f2c9a10",
        "generationIndex": 1,
        "mediaType": "IMAGE",
        "type": "AI_GENERATED",
        "prompt": "Diamond necklace on black velvet",
        "createdAt": "2026-11-25T09:00:00.000Z",
        "updatedAt": "2026-11-25T09:00:00.000Z"
      }
    ]
  }
}
```

(`images` ar `savedDesigns` e 4ta kore item thakbe. Ekhane shortcut e 1ta dekhano hoyeche.)

### Response B: kisu image fail, kisu successful (HTTP 201, `partial: true`)

Pura request fail hoy na. Je gula hoyeche segula ashbe.

```json
{
  "success": true,
  "statusCode": 201,
  "message": "3 of 4 images generated. Some images failed - see \"failed\" for details.",
  "data": {
    "status": "partial",
    "partial": true,
    "requested": 4,
    "generationId": "3f1c6a52-9d0e-4d0b-8a57-2b4f1f2c9a10",
    "images": [
      { "index": 1, "url": "...", "thumbnail_url": "..." },
      { "index": 3, "url": "...", "thumbnail_url": "..." },
      { "index": 4, "url": "...", "thumbnail_url": "..." }
    ],
    "failed": [
      {
        "index": 2,
        "status_code": 429,
        "code": "QUOTA_EXCEEDED",
        "message": "Image generation quota exceeded. Please wait a moment and retry."
      }
    ],
    "savedDesigns": [
      { "title": "Necklace #1", "generationIndex": 1, "generationId": "3f1c..." },
      { "title": "Necklace #3", "generationIndex": 3, "generationId": "3f1c..." },
      { "title": "Necklace #4", "generationIndex": 4, "generationId": "3f1c..." }
    ]
  }
}
```

Note: `index` original request er position. `#2` fail korle baki gula `#1, #3, #4` thakbe.
UI suggestion: 3ta image dekhao + niche chhoto banner: "1 ti image toiri hoyni. Abar try korun".

### Response C: sob image fail (HTTP error)

```json
{
  "success": false,
  "message": "AI Service Error: Image generation quota exceeded. Please wait a moment and retry.",
  "errorCode": "AI_QUOTA_EXCEEDED",
  "errorDetails": [
    { "index": 1, "status_code": 429, "code": "QUOTA_EXCEEDED", "message": "..." }
  ]
}
```

### `errorCode` table

| HTTP | `errorCode` | Mane | App e ki dekhabe |
|---|---|---|---|
| 429 | `AI_QUOTA_EXCEEDED` | Provider limit | "Ekhon onek request. Kichukkhon pore try korun" |
| 504 | `AI_TIMEOUT` | Beshi shomoy lagse | "Toiri hote beshi shomoy lagche. Abar try korun" |
| 503 | `AI_UNAVAILABLE` | AI server offline | "Service ekhon unavailable. Pore try korun" |
| 502/5xx | `AI_PROVIDER_ERROR` | Provider er temporary shomossha | "Temporary shomossha. Abar try korun" |
| 400 | `AI_BAD_REQUEST` / `AI_PROVIDER_REJECTED` | Prompt reject hoyeche | "Prompt ta poriborton kore abar try korun" |
| 502 | `AI_NO_IMAGE_RETURNED` | Provider kono image dey nai | "Prompt ta onnovabe likhe dekhun" |
| 502 | `AI_STORAGE_ERROR` | Save korte parini | "Image save hoyni. Abar try korun" |
| 401 | (token error) | Login expire | Login page e pathao |

`errorCode` na thakle (jemon validation error) `message` ta dekhao.

---

## 2. Designs list (grouping + thumbnail)

`GET /design/my-designs?tab=generated&page=1&limit=20`

(`tab`: `all` / `generated` / `uploaded` / `video` / `music`)
Recent: `GET /design/recent?limit=5`, Single: `GET /design/:id`

Notun field gula:

| Field | Type | Mane |
|---|---|---|
| `generationId` | string \| null | Ek generate request er sob image e same. Single upload / video / music / purono design e `null` |
| `generationIndex` | int \| null | Batch er vitor position (1, 2, 3, 4) |
| `thumbnailUrl` | string \| null | Chhoto WebP preview (~720px). List/grid e eta use koro |
| `imageUrl` | string | **Full resolution.** Full screen / zoom / download e eta |

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Designs retrieved successfully",
  "data": [
    {
      "id": "674f0c2a9b1e4a0012a3b4c5",
      "title": "Necklace #1",
      "imageUrl": "https://.../diamond/images/ab12-diamond-image-1.png",
      "thumbnailUrl": "https://.../diamond/images/thumbs/cd34-diamond-image-1-thumb.webp",
      "generationId": "3f1c6a52-9d0e-4d0b-8a57-2b4f1f2c9a10",
      "generationIndex": 1,
      "mediaType": "IMAGE",
      "type": "AI_GENERATED",
      "prompt": "Diamond necklace on black velvet",
      "createdAt": "2026-11-25T09:00:00.000Z"
    },
    {
      "id": "674e...",
      "title": "Ring",
      "imageUrl": "https://.../designs/old-upload.png",
      "thumbnailUrl": "https://.../designs/old-upload.png",
      "generationId": null,
      "generationIndex": null,
      "mediaType": "IMAGE",
      "type": "UPLOADED"
    },
    {
      "id": "674d...",
      "title": "AI Diamond Video",
      "imageUrl": "https://.../diamond/videos/xyz.mp4",
      "thumbnailUrl": null,
      "generationId": null,
      "mediaType": "VIDEO"
    }
  ],
  "metaData": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 },
  "stats": { "totalDesigns": 42, "counts": { "all": 42, "generated": 30, "uploaded": 8, "video": 3, "music": 1 } }
}
```

### Grouping logic (pseudo code)

```js
// generationId thakle group, na thakle single
const groups = new Map();
const items = [];
for (const d of designs) {
  if (d.generationId) {
    if (!groups.has(d.generationId)) {
      const g = { type: "batch", id: d.generationId, images: [] };
      groups.set(d.generationId, g);
      items.push(g);              // list e prothom image er position e batch boshbe
    }
    groups.get(d.generationId).images.push(d);
  } else {
    items.push({ type: "single", design: d });
  }
}
// batch er vitor sort: images.sort((a, b) => a.generationIndex - b.generationIndex)
```

Pagination er shomoy ekta batch duita page e bhag hote pare (jodi 20 er border e porhe). Tai next page asle `generationId` map ta merge koro, notun group baniyo na.

### Rules

- Grid/list/card e **sobshomoy `thumbnailUrl`** use koro, `imageUrl` na. 4ta full-res ekshathe load korle slow hobe.
- `thumbnailUrl` null hole (shudhu video/music) placeholder icon dekhao.
- Purono image e `thumbnailUrl == imageUrl` ashbe (ekhono thumbnail toiri hoyni). Tomader kono special case lagbe na.
- Image detail / zoom / download e `imageUrl` khulo.

---

## 3. Image URL gula

- URL gula **permanent public URL** (presigned na), tai expire hoy na. Cache kora image broken hobe na.
- S3 te `Cache-Control: max-age=1 year, immutable` deya ache. App er image cache (Glide / Kingfisher / cached_network_image) e URL ke cache key hishebe use korte paro.

---

## 4. Ekta generate er por manual save korle (optional)

Jodi `saveToDesigns: false` diye generate koro ar pore user "Save" tap kore:

`POST /ai/save-creation`

```json
{
  "title": "Necklace #1",
  "mediaUrl": "<images[i].url>",
  "mediaType": "IMAGE",
  "publicId": "<images[i].key>",
  "thumbnailUrl": "<images[i].thumbnail_url>",
  "thumbnailKey": "<images[i].thumbnail_key>",
  "generationId": "<data.generationId>",
  "generationIndex": 1,
  "prompt": "<data.final_prompt>"
}
```

Sob batch image e **same `generationId`** pathao, tahole list e group hoye thakbe.

---

## Quick test (curl)

```bash
curl -X POST https://dimond-pay.duckdns.org/api/v1/ai/generate-image \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"prompt":"Diamond ring macro shot","number_of_images":4,"saveToDesigns":true,"title":"Ring"}'

curl "https://dimond-pay.duckdns.org/api/v1/design/my-designs?tab=generated" \
  -H "Authorization: Bearer $TOKEN"
```

## FAQ

- **Backend e `GET /designs` bolechilo, ta kothay?** Asol path `GET /design/my-designs` (singular `design`).
- **Single image e `generationId` thake?** Hoyto, generate kora image e thake (batch of 1). Upload kora image, video, music e `null`. Duita e kaj kore, `null` hole single dhore nao.
- **Purono design e `generationId`?** `null`. Purono gula ager moto title/timestamp diye group korte parbe na, tai single hishebe dekhao.
