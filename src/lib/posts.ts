import fs from 'fs';
import path from 'path';
import { cache } from 'react';
import matter from 'gray-matter';
import { remark } from 'remark';
import html from 'remark-html';
import { notFound } from 'next/navigation';
import { selectPostBySlug, selectAllPosts, PostRow } from '../db/queries';
import { sanitizePostHtml } from './sanitize';

const postsDirectory = path.join(process.cwd(), 'content/posts');

export interface PostData {
  id: string;
  title: string;
  date: string;
  description: string;
  author: string;
  category: string;
  tags: string[];
  coverImage: string;
  slug: string;
  /** Author's single most actionable sentence, surfaced as the Key Takeaway. */
  takeaway?: string;
  /** Author user id, present only for user-submitted posts (profile listing). */
  authorId?: string;
  /** Raw markdown body used by ThreadCard to calculate accurate read times. */
  rawMarkdown?: string;
}

export interface PostContent extends PostData {
  contentHtml: string;
  /** True when the post was submitted by a logged-in user (not an MDX file). */
  isUserContent?: boolean;
}

/** A post authored by a logged-in user, stored in Postgres. */
export interface UserPost {
  slug: string;
  title: string;
  date: string;
  description: string;
  author: string;
  /** Id of the logged-in user who wrote this post (for profile listing). */
  authorId: string;
  category: string;
  tags: string[];
  coverImage: string;
  rawMarkdown: string;
}

function readMdxPostData(): PostData[] {
  let fileNames: string[];
  try {
    fileNames = fs.readdirSync(postsDirectory);
  } catch {
    return [];
  }

  return fileNames
    .filter((fileName) => fileName.endsWith('.mdx'))
    .map((fileName) => {
      const id = fileName.replace(/\.mdx$/, '');
      const fullPath = path.join(postsDirectory, fileName);
      const fileContents = fs.readFileSync(fullPath, 'utf8');
      const matterResult = matter(fileContents);
      const frontmatter = matterResult.data as Omit<
        PostData,
        'id' | 'slug' | 'rawMarkdown'
      > & { slug?: string };

      return {
        ...frontmatter,
        id,
        slug: frontmatter.slug || id,
        rawMarkdown: matterResult.content,
      };
    });
}

function toUserPost(row: PostRow): UserPost {
  return {
    slug: row.slug,
    title: row.title,
    date: row.date,
    description: row.description,
    author: row.author,
    authorId: row.authorId ?? '',
    category: row.category,
    tags: normalizeTags(row.tags),
    coverImage: row.coverImage,
    rawMarkdown: row.rawMarkdown,
  };
}

/** tags may arrive as a JSON string when the pooler returns raw JSONB. */
function normalizeTags(tags: unknown): string[] {
  if (Array.isArray(tags)) return tags;
  if (typeof tags === 'string') {
    try {
      const parsed = JSON.parse(tags);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

/** Fetch a single user-submitted post (full record incl. rawMarkdown), or undefined. */
export async function getUserPostBySlug(slug: string): Promise<UserPost | undefined> {
  const row = await selectPostBySlug(slug);
  return row ? toUserPost(row) : undefined;
}

/** User-submitted posts, mapped into the shared PostData shape. */
export async function getUserPosts(): Promise<PostData[]> {
  const rows = await selectAllPosts();
  return rows.map((row) => ({
    id: row.slug,
    slug: row.slug,
    title: row.title,
    date: row.date,
    description: row.description,
    author: row.author,
    category: row.category,
    tags: normalizeTags(row.tags),
    coverImage: row.coverImage,
    authorId: row.authorId ?? undefined,
    rawMarkdown: row.rawMarkdown,
  }));
}

/** All posts — authored MDX files plus user submissions — sorted by date desc. */
export async function getSortedPostsData(): Promise<PostData[]> {
  return [...readMdxPostData(), ...(await getUserPosts())].sort((a, b) =>
    a.date < b.date ? 1 : -1
  );
}

/** All slugs (MDX + user posts) for static generation, flat { slug } format. */
export async function getAllPostIds(): Promise<{ slug: string }[]> {
  const slugs = new Set<string>();
  try {
    for (const fileName of fs.readdirSync(postsDirectory)) {
      if (fileName.endsWith('.mdx')) {
        slugs.add(fileName.replace(/\.mdx$/, ''));
      }
    }
  } catch {
    /* posts dir missing — user posts only */
  }
  for (const row of await selectAllPosts()) {
    slugs.add(row.slug);
  }
  return Array.from(slugs).map((slug) => ({ slug }));
}

export const getPostData = cache(async (slug: string): Promise<PostContent> => {
  // Prevent path traversal if a malformed slug is requested
  if (!/^[a-zA-Z0-9-_]+$/.test(slug)) {
    notFound();
  }

  // 1) Try an authored MDX file first.
  const fullPath = path.join(postsDirectory, `${slug}.mdx`);
  if (fs.existsSync(fullPath)) {
    const fileContents = fs.readFileSync(fullPath, 'utf8');
    const matterResult = matter(fileContents);
    const processedContent = await remark().use(html).process(matterResult.content);
    const frontmatter = matterResult.data as Omit<
      PostContent,
      'id' | 'slug' | 'contentHtml' | 'isUserContent' | 'takeaway' | 'rawMarkdown'
    > & { id?: string; takeaway?: string };

    return {
      ...frontmatter,
      id: frontmatter.id || slug,
      slug,
      contentHtml: sanitizePostHtml(processedContent.toString()),
      takeaway: frontmatter.takeaway,
      rawMarkdown: matterResult.content,
    };
  }

  // 2) Fall back to a user-submitted post in Postgres.
  const row = await selectPostBySlug(slug);
  if (row) {
    const processedContent = await remark().use(html).process(row.rawMarkdown);
    return {
      id: row.slug,
      slug: row.slug,
      title: row.title,
      date: row.date,
      description: row.description,
      author: row.author,
      category: row.category,
      tags: normalizeTags(row.tags),
      coverImage: row.coverImage,
      contentHtml: sanitizePostHtml(processedContent.toString()),
      isUserContent: true,
      authorId: row.authorId ?? undefined,
      rawMarkdown: row.rawMarkdown,
    };
  }

  // Return a clean HTTP 404 instead of crashing with HTTP 500
  notFound();
});
