import { NextResponse } from "next/server"
import { isAuthenticated } from "@/lib/auth"
import { getSiteNames, setSiteNames } from "@/lib/posts"
import type { Language, SiteNames } from "@/lib/i18n"

const LANGUAGES: Language[] = ["en", "zh-CN", "zh-TW", "ja"]
const MAX_SITE_NAME_LENGTH = 60

export async function GET() {
  try {
    const names = await getSiteNames()
    return NextResponse.json({ names }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("Failed to fetch website names:", error)
    return NextResponse.json({ error: "Failed to fetch website names" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    if (!await isAuthenticated()) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    }

    const body = await request.json()
    if (
      !body?.names ||
      typeof body.names !== "object" ||
      LANGUAGES.some((language) =>
        typeof body.names[language] !== "string" ||
        body.names[language].length > MAX_SITE_NAME_LENGTH
      )
    ) {
      return NextResponse.json({ error: "Invalid website names" }, { status: 400 })
    }

    const names: SiteNames = {
      en: body.names.en.trim(),
      "zh-CN": body.names["zh-CN"].trim(),
      "zh-TW": body.names["zh-TW"].trim(),
      ja: body.names.ja.trim(),
    }
    await setSiteNames(names)
    return NextResponse.json({ names })
  } catch (error) {
    console.error("Failed to save website names:", error)
    return NextResponse.json({ error: "Failed to save website names" }, { status: 500 })
  }
}
