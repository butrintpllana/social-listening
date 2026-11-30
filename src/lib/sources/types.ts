export type FoundPost ={
    platform: string;
    externalId: string;
    author: string;
    title: string | null;
    body: string;
    url: string;
    community: string | null;
    postedAt: Date;
    // Optional: not every platform gives us these numbers.
    likeCount?: number | null;
    replyCount?: number | null;
    repostCount?: number | null;

}