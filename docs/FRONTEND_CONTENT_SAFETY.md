# Content Safety (18+ blocking): Frontend Guide

The backend blocks adult (18+), sexual and nude content on every AI and upload endpoint.
Even if the app skips the checks below, the server still checks every request.

## Error responses to handle

| HTTP | `errorCode` | When | What to show |
|------|-------------|------|--------------|
| 400 | `CONTENT_POLICY_VIOLATION` | Prompt, title, lyrics or uploaded image is not allowed | The `message` from the response, and keep the user's input so they can edit it |
| 422 | `UNSAFE_OUTPUT_BLOCKED` | The prompt passed, but **every** generated image failed the safety check and was deleted | The `message` and suggest a different prompt |
| 503 | `MODERATION_UNAVAILABLE` | The safety check service is temporarily down | "Please try again in a moment" |

Example:

```json
{
  "success": false,
  "message": "This request is not allowed. Adult (18+), sexual or nude content cannot be created in this app. Please change your prompt and try again.",
  "errorCode": "CONTENT_POLICY_VIOLATION"
}
```

### Partial results from `POST /api/v1/ai/generate-image`

When some (not all) generated images are unsafe, they are removed. The response is a normal
partial success (`partial: true`), and the removed images appear in `failed` with
`code: "CONTENT_BLOCKED"`. Show only the images in `images`.

## Optional pre-check endpoints

Use these to warn the user before they spend a generation. Both require the auth token.

### `POST /api/v1/moderation/check-prompt`

```json
{ "prompt": "diamond ring on a velvet cushion" }
```

Response `data`:

```json
{ "allowed": true, "categories": [] }
```

### `POST /api/v1/moderation/check-image`

`multipart/form-data` with field `image` (JPG, PNG or WEBP). Response `data`:

```json
{ "allowed": false, "categories": ["sexual"], "checked": true }
```

`checked: false` means the server has no image moderation key configured, so the image was not
actually checked.

## What is checked

| Endpoint | Checked |
|----------|---------|
| `ai/generate-image` | prompt, title, **every generated image** |
| `ai/text-to-video` | prompt, title |
| `ai/image-to-video` | prompt, title, uploaded image |
| `ai/text-to-music` | prompt, lyrics, song name, style |
| `ai/enhance-audio` | prompt, title |
| `ai/save-creation` | title, prompt, image URL (for `IMAGE`) |
| `design/upload` | title, prompt, uploaded image |
| `PATCH design/:id` | new title |
