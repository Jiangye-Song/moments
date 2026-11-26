import { NextResponse } from "next/server"
import { getPresignedMusicUploadUrl } from "@/lib/b2"
import { isAuthenticated } from "@/lib/auth"
import { getBackgroundMusicUrl, setBackgroundMusicUrl } from "@/lib/posts"

const AUDIO_CONTENT_TYPES = new Set([
  "audio/aac",
  "audio/flac",
  "audio/mp4",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
  "audio/webm",
  "audio/x-m4a",
  "audio/x-wav",
])

export async function GET() {
  try {
    const url = await getBackgroundMusicUrl()
    return NextResponse.json({ url }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("Failed to fetch background music:", error)
    return NextResponse.json({ error: "Failed to fetch background music" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    if (!await isAuthenticated()) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    }

    const body = await request.json()
    if (typeof body.name !== "string" || !body.name.trim() || !AUDIO_CONTENT_TYPES.has(body.type)) {
      return NextResponse.json({ error: "Invalid audio file" }, { status: 400 })
    }

    const upload = await getPresignedMusicUploadUrl(body.name, body.type)
    return NextResponse.json({
      name: body.name,
      presignedUrl: upload.presignedUrl,
      publicUrl: upload.publicUrl,
    })
  } catch (error) {
    console.error("Failed to create background music upload URL:", error)
    return NextResponse.json({ error: "Failed to prepare background music upload" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    if (!await isAuthenticated()) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    }

    const body = await request.json()
    if (typeof body.url !== "string" || !body.url.trim()) {
      return NextResponse.json({ error: "Music URL is required" }, { status: 400 })
    }

    await setBackgroundMusicUrl(body.url)
    return NextResponse.json({ url: body.url })
  } catch (error) {
    console.error("Failed to save background music:", error)
    return NextResponse.json({ error: "Failed to save background music" }, { status: 500 })
  }
}
