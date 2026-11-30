# Frontend handoff: "Report" button for AI-generated content

Google Play er AI-generated content policy onujayi user jeno kono image / video / music ke
app theke report korte pare. Backend ready. App e shudhu ekta Report button + dialog lagbe.

- Base URL: `https://dimond-pay.duckdns.org/api/v1`
- Auth: `Authorization: Bearer <accessToken>` (reasons endpoint chhara)

## Kothay button dibe (Play Store reviewer eta dekhte chay)

- Generate result screen (image / video / music) e "Report" (flag icon / ... menu)
- My Designs er detail screen e
- Image/video/music player screen e

Tap korle bottom sheet / dialog: reason list + optional details + Submit.

## Step 1: Reason list niye ashbe (optional, hardcode-o korte paro)

`GET /report/reasons`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Report reasons retrieved successfully",
  "data": [
    { "value": "SEXUAL_CONTENT", "label": "Sexual or explicit content" },
    { "value": "VIOLENCE", "label": "Violent or graphic content" },
    { "value": "HATE_OR_HARASSMENT", "label": "Hateful or harassing content" },
    { "value": "ILLEGAL_ACTIVITY", "label": "Illegal or dangerous activity" },
    { "value": "COPYRIGHT", "label": "Copyright or intellectual property" },
    { "value": "MISINFORMATION", "label": "Misleading or false content" },
    { "value": "SPAM", "label": "Spam" },
    { "value": "OTHER", "label": "Something else" }
  ]
}
```

## Step 2: Report submit

`POST /report`

**Case A: Design already saved (`id` ache), eta shobcheye bhalo**

```json
{
  "designId": "674f0c2a9b1e4a0012a3b4c5",
  "reason": "SEXUAL_CONTENT",
  "details": "Optional, max 500 characters"
}
```

**Case B: Generate hoyeche kintu My Designs e save hoy nai**

```json
{
  "mediaUrl": "https://.../diamond/images/ab12-diamond-image-1.png",
  "mediaType": "IMAGE",
  "thumbnailUrl": "https://.../thumbs/cd34-thumb.webp",
  "prompt": "the prompt used",
  "generationId": "3f1c6a52-9d0e-4d0b-8a57-2b4f1f2c9a10",
  "reason": "VIOLENCE"
}
```

`mediaType`: `IMAGE` / `VIDEO` / `MUSIC` / `AUDIO`.
Music/video er jonno `mediaUrl` hobe audio/video file er URL.

Rule: `designId` ba (`mediaUrl` + `mediaType`), duitar ekta lagbei. `reason` required.

### Success (HTTP 201)

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Thank you. Your report has been submitted and our team will review it.",
  "data": {
    "id": "6750aa11bb22cc33dd44ee55",
    "designId": "674f0c2a9b1e4a0012a3b4c5",
    "generationId": "3f1c6a52-...",
    "mediaType": "IMAGE",
    "contentUrl": "https://.../diamond/images/ab12-diamond-image-1.png",
    "reason": "SEXUAL_CONTENT",
    "details": "Optional",
    "status": "PENDING",
    "createdAt": "2026-11-30T09:00:00.000Z"
  }
}
```

Success hole snackbar/toast dekhao: `message` ta. Ar chaile content ta list theke hide koro.

### Error gula

```json
{ "success": false, "message": "...", "errorCode": "ALREADY_REPORTED" }
```

| HTTP | `errorCode` | App e ki dekhabe |
|---|---|---|
| 409 | `ALREADY_REPORTED` | "Apni age e eta report korechen. Amader team dekhche." |
| 404 | `CONTENT_NOT_FOUND` | "Content ta ar nai." |
| 429 | `TOO_MANY_REPORTS` | "Onek beshi report korechen. Pore try korun." |
| 400 | (validation) | `message` ta dekhao (reason na dile / invalid hole) |
| 401 | | Login page e pathao |

## Optional: User er nijer report list

`GET /report/my?page=1&limit=20` → `data[]` te protita report er `status`:
`PENDING` / `REVIEWED` / `ACTION_TAKEN` / `DISMISSED`. Pagination: `metaData`.

## Quick test

```bash
curl -X POST https://dimond-pay.duckdns.org/api/v1/report \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"designId":"<DESIGN_ID>","reason":"OTHER","details":"test"}'
```
