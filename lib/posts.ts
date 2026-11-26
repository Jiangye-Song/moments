import { db } from "./db"
import { posts, comments, profile, settings, specialUsernames } from "./schema"
import { eq, desc, ilike, or, sql, and, inArray } from "drizzle-orm"
import { DeleteObjectCommand } from "@aws-sdk/client-s3"
import { storageBucketName, storageClient, storageKeyFromUrl } from "./storage"
import type { Post, ProfileSettings, Comment } from "@/types"
import type { Language, SiteNames } from "@/lib/i18n"


const DEFAULT_PROFILE: ProfileSettings = {
  name: "Moments",
  avatarUrl: null,
  bannerUrl: null,
  primaryColor: null,
  colorSource: "banner",
}

// Extract hashtags from text
export function extractHashtags(text: string): string[] {
  const hashtagRegex = /#[\w\u4e00-\u9fff]+/g
  const matches = text.match(hashtagRegex) || []
  return [...new Set(matches.map(tag => tag.toLowerCase()))]
}

// Helper to ensure JSONB fields are properly parsed as arrays
function parseJsonArray<T>(value: T[] | string | null | undefined, defaultValue: T[] = []): T[] {
  if (!value) return defaultValue
  if (Array.isArray(value)) return value
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return Array.isArray(parsed) ? parsed : defaultValue
    } catch {
      return defaultValue
    }
  }
  return defaultValue
}

export async function getPosts(options?: { limit?: number; cursor?: string; search?: string; hashtag?: string; includeHidden?: boolean }): Promise<{ posts: Post[]; nextCursor: string | null }> {
  const limit = options?.limit || 10
  const cursor = options?.cursor
  const search = options?.search?.toLowerCase()
  const hashtag = options?.hashtag?.toLowerCase()
  
  // Order by event date (desc) so latest events appear first, then by createdAt for same-date posts
  let dbPosts = await db.select().from(posts)
    .where(options?.includeHidden ? undefined : eq(posts.isVisible, true))
    .orderBy(desc(posts.date), desc(posts.createdAt)).limit(100) // Get more for filtering
  
  // Filter by cursor (now using date + createdAt for pagination)
  if (cursor) {
    const [cursorDate, cursorCreatedAt] = cursor.split('|')
    dbPosts = dbPosts.filter(post => {
      if (post.date < cursorDate) return true
      if (post.date === cursorDate && post.createdAt < new Date(cursorCreatedAt)) return true
      return false
    })
  }
  
  // Filter by search query (searches in title and description)
  if (search) {
    dbPosts = dbPosts.filter(post => 
      post.title.toLowerCase().includes(search) ||
      post.description.toLowerCase().includes(search)
    )
  }
  
  // Filter by hashtag
  if (hashtag) {
    const searchTag = hashtag.startsWith('#') ? hashtag : `#${hashtag}`
    dbPosts = dbPosts.filter(post => {
      const postHashtags = parseJsonArray<string>(post.hashtags)
      return postHashtags.some(tag => tag === searchTag)
    })
  }
  
  // Take only the requested limit
  const hasMore = dbPosts.length > limit
  const postsToReturn = dbPosts.slice(0, limit)
  
  const result: Post[] = await Promise.all(
    postsToReturn.map(async (post) => {
      const postComments = await db.select().from(comments).where(eq(comments.postId, post.id))
      return {
        id: post.id,
        title: post.title,
        photos: parseJsonArray(post.photos),
        description: post.description,
        date: post.date,
        endDate: post.endDate || undefined,
        location: post.location || undefined,
        isVisible: post.isVisible,
        createdAt: post.createdAt.toISOString(),
        likes: parseJsonArray(post.likes),
        hashtags: parseJsonArray(post.hashtags),
        comments: postComments.map((c) => ({
          id: c.id,
          username: c.username,
          text: c.text,
          createdAt: c.createdAt.toISOString(),
          replies: parseJsonArray(c.replies),
        })),
      }
    })
  )
  
  const nextCursor = hasMore && postsToReturn.length > 0 
    ? `${postsToReturn[postsToReturn.length - 1].date}|${postsToReturn[postsToReturn.length - 1].createdAt.toISOString()}`
    : null
  
  return { posts: result, nextCursor }
}

export async function getTotalPostCount(): Promise<number> {
  const result = await db.select({ count: sql<number>`count(*)` }).from(posts)
  return Number(result[0]?.count ?? 0)
}

export async function getProfile(): Promise<ProfileSettings> {
  const profiles = await db.select().from(profile).limit(1)
  
  if (profiles.length === 0) {
    // Create default profile
    const [newProfile] = await db.insert(profile).values({
      name: DEFAULT_PROFILE.name,
      avatarUrl: DEFAULT_PROFILE.avatarUrl,
      bannerUrl: DEFAULT_PROFILE.bannerUrl,
      primaryColor: DEFAULT_PROFILE.primaryColor,
      colorSource: DEFAULT_PROFILE.colorSource,
    }).returning()
    
    return {
      name: newProfile.name,
      avatarUrl: newProfile.avatarUrl,
      bannerUrl: newProfile.bannerUrl,
      primaryColor: newProfile.primaryColor,
      colorSource: (newProfile.colorSource as 'banner' | 'custom') || 'banner',
    }
  }
  
  return {
    name: profiles[0].name,
    avatarUrl: profiles[0].avatarUrl,
    bannerUrl: profiles[0].bannerUrl,
    primaryColor: profiles[0].primaryColor,
    colorSource: (profiles[0].colorSource as 'banner' | 'custom') || 'banner',
  }
}

export async function updateProfile(profileData: Partial<ProfileSettings>): Promise<ProfileSettings> {
  const profiles = await db.select().from(profile).limit(1)
  
  if (profiles.length === 0) {
    const [newProfile] = await db.insert(profile).values({
      name: profileData.name || DEFAULT_PROFILE.name,
      avatarUrl: profileData.avatarUrl ?? DEFAULT_PROFILE.avatarUrl,
      bannerUrl: profileData.bannerUrl ?? DEFAULT_PROFILE.bannerUrl,
      primaryColor: profileData.primaryColor ?? DEFAULT_PROFILE.primaryColor,
      colorSource: profileData.colorSource ?? DEFAULT_PROFILE.colorSource,
    }).returning()
    
    return {
      name: newProfile.name,
      avatarUrl: newProfile.avatarUrl,
      bannerUrl: newProfile.bannerUrl,
      primaryColor: newProfile.primaryColor,
      colorSource: (newProfile.colorSource as 'banner' | 'custom') || 'banner',
    }
  }
  
  const [updatedProfile] = await db.update(profile)
    .set({
      ...(profileData.name !== undefined && { name: profileData.name }),
      ...(profileData.avatarUrl !== undefined && { avatarUrl: profileData.avatarUrl }),
      ...(profileData.bannerUrl !== undefined && { bannerUrl: profileData.bannerUrl }),
      ...(profileData.primaryColor !== undefined && { primaryColor: profileData.primaryColor }),
      ...(profileData.colorSource !== undefined && { colorSource: profileData.colorSource }),
    })
    .where(eq(profile.id, profiles[0].id))
    .returning()
  
  return {
    name: updatedProfile.name,
    avatarUrl: updatedProfile.avatarUrl,
    bannerUrl: updatedProfile.bannerUrl,
    primaryColor: updatedProfile.primaryColor,
    colorSource: (updatedProfile.colorSource as 'banner' | 'custom') || 'banner',
  }
}

export async function addPost(post: Omit<Post, "id" | "createdAt" | "likes" | "comments" | "hashtags" | "isVisible">): Promise<Post> {
  const hashtags = extractHashtags(post.description)
  
  const [newPost] = await db.insert(posts).values({
    title: post.title,
    description: post.description,
    date: post.date,
    endDate: post.endDate || null,
    location: post.location || null,
    photos: post.photos,
    likes: [],
    hashtags,
  }).returning()
  
  return {
    id: newPost.id,
    title: newPost.title,
    photos: parseJsonArray(newPost.photos),
    description: newPost.description,
    date: newPost.date,
    endDate: newPost.endDate || undefined,
    location: newPost.location || undefined,
    isVisible: newPost.isVisible,
    createdAt: newPost.createdAt.toISOString(),
    likes: parseJsonArray(newPost.likes),
    hashtags: parseJsonArray(newPost.hashtags),
    comments: [],
  }
}

// Helper to delete a photo from B2
async function deletePhotoFromStorage(url: string): Promise<void> {
  try {
    // Extract the key from the URL
    const key = storageKeyFromUrl(url)
    
    if (key) {
      await storageClient.send(new DeleteObjectCommand({
        Bucket: storageBucketName,
        Key: key,
      }))
    }
  } catch (error) {
    console.error("Failed to delete photo from storage:", error)
    // Don't throw - photo might already be deleted or URL might be from old storage
  }
}

export async function updatePost(
  postId: string,
  updates: Partial<Pick<Post, "title" | "description" | "date" | "endDate" | "location" | "photos" | "isVisible">>,
): Promise<Post | null> {
  const existingPosts = await db.select().from(posts).where(eq(posts.id, postId))
  if (existingPosts.length === 0) return null
  
  const existingPost = existingPosts[0]
  const existingPhotos = parseJsonArray(existingPost.photos)
  
  if (updates.photos) {
    const newPhotoUrls = new Set(updates.photos.map((p) => p.url))
    
    // Delete photos that are no longer in the post
    for (const oldPhoto of existingPhotos) {
      if (!newPhotoUrls.has(oldPhoto.url)) {
        await deletePhotoFromStorage(oldPhoto.url)
      }
    }
  }
  
  // Extract hashtags if description is updated
  const hashtags = updates.description ? extractHashtags(updates.description) : undefined
  
  const [updatedPost] = await db.update(posts)
    .set({
      ...(updates.title !== undefined && { title: updates.title }),
      ...(updates.description !== undefined && { description: updates.description }),
      ...(updates.date !== undefined && { date: updates.date }),
      ...(updates.endDate !== undefined && { endDate: updates.endDate || null }),
      ...(updates.location !== undefined && { location: updates.location || null }),
      ...(updates.photos !== undefined && { photos: updates.photos }),
      ...(updates.isVisible !== undefined && { isVisible: updates.isVisible }),
      ...(hashtags !== undefined && { hashtags }),
    })
    .where(eq(posts.id, postId))
    .returning()
  
  const postComments = await db.select().from(comments).where(eq(comments.postId, postId))
  
  return {
    id: updatedPost.id,
    title: updatedPost.title,
    photos: parseJsonArray(updatedPost.photos),
    description: updatedPost.description,
    date: updatedPost.date,
    endDate: updatedPost.endDate || undefined,
    location: updatedPost.location || undefined,
    isVisible: updatedPost.isVisible,
    createdAt: updatedPost.createdAt.toISOString(),
    likes: parseJsonArray(updatedPost.likes),
    hashtags: parseJsonArray(updatedPost.hashtags),
    comments: postComments.map((c) => ({
      id: c.id,
      username: c.username,
      text: c.text,
      createdAt: c.createdAt.toISOString(),
      replies: parseJsonArray(c.replies),
    })),
  }
}

export async function deletePost(postId: string): Promise<void> {
  const existingPosts = await db.select().from(posts).where(eq(posts.id, postId))
  
  if (existingPosts.length > 0) {
    const post = existingPosts[0]
    const photos = parseJsonArray(post.photos)
    for (const photo of photos) {
      await deletePhotoFromStorage(photo.url)
    }
  }
  
  // Comments are deleted automatically due to cascade
  await db.delete(posts).where(eq(posts.id, postId))
}

export async function addLike(postId: string, username: string): Promise<{ success: boolean; alreadyLiked: boolean }> {
  const existingPosts = await db.select().from(posts).where(eq(posts.id, postId))
  if (existingPosts.length === 0) return { success: false, alreadyLiked: false }
  
  const post = existingPosts[0]
  const likesArray = parseJsonArray(post.likes)
  
  if (likesArray.includes(username)) {
    return { success: true, alreadyLiked: true }
  }
  
  await db.update(posts)
    .set({ likes: [...likesArray, username] })
    .where(eq(posts.id, postId))
  
  return { success: true, alreadyLiked: false }
}

export async function addComment(postId: string, username: string, text: string): Promise<Comment | null> {
  const existingPosts = await db.select().from(posts).where(eq(posts.id, postId))
  if (existingPosts.length === 0) return null
  
  const [newComment] = await db.insert(comments).values({
    postId,
    username,
    text,
  }).returning()
  
  return {
    id: newComment.id,
    username: newComment.username,
    text: newComment.text,
    createdAt: newComment.createdAt.toISOString(),
    replies: [],
  }
}

export async function deleteComment(postId: string, commentId: string): Promise<boolean> {
  const existingPosts = await db.select().from(posts).where(eq(posts.id, postId))
  if (existingPosts.length === 0) return false
  
  await db.delete(comments).where(eq(comments.id, commentId))
  return true
}

export async function replyToComment(
  postId: string, 
  commentId: string, 
  replyText: string, 
  replyUsername: string,
  replyTo?: string  // username being replied to (when replying to another reply)
): Promise<boolean> {
  const existingPosts = await db.select().from(posts).where(eq(posts.id, postId))
  if (existingPosts.length === 0) return false
  
  const existingComments = await db.select().from(comments).where(eq(comments.id, commentId))
  if (existingComments.length === 0) return false
  
  const comment = existingComments[0]
  const currentReplies = parseJsonArray(comment.replies)
  
  const newReply = {
    id: crypto.randomUUID(),
    username: replyUsername,
    text: replyText,
    replyTo,
    createdAt: new Date().toISOString(),
  }
  
  await db.update(comments)
    .set({
      replies: [...currentReplies, newReply],
    })
    .where(eq(comments.id, commentId))
  
  return true
}

export async function deleteReply(postId: string, commentId: string, replyId: string): Promise<boolean> {
  const existingPosts = await db.select().from(posts).where(eq(posts.id, postId))
  if (existingPosts.length === 0) return false
  
  const existingComments = await db.select().from(comments).where(eq(comments.id, commentId))
  if (existingComments.length === 0) return false
  
  const comment = existingComments[0]
  const currentReplies = parseJsonArray(comment.replies)
  const newReplies = currentReplies.filter((r: { id: string }) => r.id !== replyId)
  
  await db.update(comments)
    .set({ replies: newReplies })
    .where(eq(comments.id, commentId))
  
  return true
}

export async function removeLike(postId: string, username: string): Promise<boolean> {
  const existingPosts = await db.select().from(posts).where(eq(posts.id, postId))
  if (existingPosts.length === 0) return false
  
  const post = existingPosts[0]
  const likesArray = parseJsonArray(post.likes)
  const newLikes = likesArray.filter(u => u !== username)
  
  await db.update(posts)
    .set({ likes: newLikes })
    .where(eq(posts.id, postId))
  
  return true
}

export async function checkUsernameRestricted(username: string): Promise<boolean> {
  const lowerUsername = username.toLowerCase()
  
  const restricted = await db
    .select()
    .from(specialUsernames)
    .where(eq(specialUsernames.restricted, "true"))
  
  for (const entry of restricted) {
    if (entry.username.toLowerCase() === lowerUsername) {
      return true
    }
  }
  
  return false
}

export async function getSpecialUsernames(): Promise<Record<string, string>> {
  const special = await db
    .select({ username: specialUsernames.username, color: specialUsernames.color })
    .from(specialUsernames)
  
  const colorMap: Record<string, string> = {}
  for (const entry of special) {
    if (entry.color) {
      colorMap[entry.username.toLowerCase()] = entry.color
    }
  }
  return colorMap
}

export async function checkUsernameExists(username: string): Promise<boolean> {
  const lowerUsername = username.toLowerCase()
  
  // Check in comments
  const commentUsers = await db
    .select({ username: comments.username })
    .from(comments)
    .limit(1000)
  
  for (const c of commentUsers) {
    if (c.username.toLowerCase() === lowerUsername) {
      return true
    }
  }
  
  // Check in post likes
  const allPosts = await db.select({ likes: posts.likes }).from(posts).limit(1000)
  
  for (const p of allPosts) {
    const likes = parseJsonArray<string>(p.likes)
    for (const like of likes) {
      if (like.toLowerCase() === lowerUsername) {
        return true
      }
    }
  }
  
  // Check in comment replies
  const allComments = await db.select({ replies: comments.replies }).from(comments).limit(1000)
  
  for (const c of allComments) {
    const replies = parseJsonArray<{ username: string }>(c.replies as { username: string }[])
    for (const reply of replies) {
      if (reply.username.toLowerCase() === lowerUsername) {
        return true
      }
    }
  }
  
  return false
}

// Maintenance mode functions
export async function getMaintenanceMode(): Promise<boolean> {
  const result = await db
    .select()
    .from(settings)
    .where(eq(settings.key, "maintenance_mode"))
    .limit(1)
  
  if (result.length === 0) return false
  return result[0].value === "true"
}

export async function setMaintenanceMode(enabled: boolean): Promise<boolean> {
  const existing = await db
    .select()
    .from(settings)
    .where(eq(settings.key, "maintenance_mode"))
    .limit(1)
  
  if (existing.length === 0) {
    await db.insert(settings).values({
      key: "maintenance_mode",
      value: enabled ? "true" : "false",
    })
  } else {
    await db
      .update(settings)
      .set({ value: enabled ? "true" : "false" })
      .where(eq(settings.key, "maintenance_mode"))
  }
  
  return enabled
}

// Protected mode functions
export async function getProtectedMode(): Promise<boolean> {
  const result = await db
    .select()
    .from(settings)
    .where(eq(settings.key, "protected_mode"))
    .limit(1)
  
  if (result.length === 0) return false
  return result[0].value === "true"
}

export async function setProtectedMode(enabled: boolean): Promise<boolean> {
  const existing = await db
    .select()
    .from(settings)
    .where(eq(settings.key, "protected_mode"))
    .limit(1)
  
  if (existing.length === 0) {
    await db.insert(settings).values({
      key: "protected_mode",
      value: enabled ? "true" : "false",
    })
  } else {
    await db
      .update(settings)
      .set({ value: enabled ? "true" : "false" })
      .where(eq(settings.key, "protected_mode"))
  }
  
  return enabled
}

const BACKGROUND_MUSIC_KEY = "background_music_url"

export async function getBackgroundMusicUrl(): Promise<string | null> {
  const [result] = await db
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, BACKGROUND_MUSIC_KEY))
    .limit(1)

  return result?.value ?? null
}

export async function setBackgroundMusicUrl(url: string): Promise<void> {
  await db.insert(settings)
    .values({ key: BACKGROUND_MUSIC_KEY, value: url })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: url },
    })
}

const SITE_NAME_LANGUAGES: Language[] = ["en", "zh-CN", "zh-TW", "ja"]
const SITE_NAME_KEYS: Record<Language, string> = {
  en: "site_name_en",
  "zh-CN": "site_name_zh_cn",
  "zh-TW": "site_name_zh_tw",
  ja: "site_name_ja",
}

export async function getSiteNames(): Promise<SiteNames> {
  const result = await db.select({ key: settings.key, value: settings.value })
    .from(settings)
    .where(inArray(settings.key, Object.values(SITE_NAME_KEYS)))

  const getName = (language: Language) =>
    result.find((item) => item.key === SITE_NAME_KEYS[language])?.value ?? ""

  return {
    en: getName("en"),
    "zh-CN": getName("zh-CN"),
    "zh-TW": getName("zh-TW"),
    ja: getName("ja"),
  }
}

export async function setSiteNames(names: SiteNames): Promise<void> {
  await db.insert(settings)
    .values(SITE_NAME_LANGUAGES.map((language) => ({
      key: SITE_NAME_KEYS[language],
      value: names[language],
    })))
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: sql`excluded.value` },
    })
}
