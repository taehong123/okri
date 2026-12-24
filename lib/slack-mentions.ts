export type SlackMentionMember = {
  memberId: string;
  displayName: string;
};

export type ResolvedSlackMentions = {
  text: string;
  mentionedMembers: SlackMentionMember[];
  unresolvedMentionCount: number;
};

const slackUserMention = /<@([A-Z0-9]+)(?:\|[^>]+)?>/giu;

/**
 * Turns Slack's opaque user mentions into names while retaining the exact OKRI
 * member IDs separately. Only active, linked workspace members are resolved.
 */
export function resolveSlackMentions(
  value: string,
  membersBySlackId: ReadonlyMap<string, SlackMentionMember>,
  botUserId = "",
): ResolvedSlackMentions {
  const mentioned = new Map<string, SlackMentionMember>();
  let unresolvedMentionCount = 0;
  const text = value.replace(slackUserMention, (_token, rawSlackUserId: string) => {
    const slackUserId = rawSlackUserId.toUpperCase();
    if (botUserId && slackUserId === botUserId.toUpperCase()) return "";
    const member = membersBySlackId.get(slackUserId) ?? membersBySlackId.get(rawSlackUserId);
    if (!member) {
      unresolvedMentionCount += 1;
      return "@미연결 Slack 멤버";
    }
    const displayName = member.displayName.trim() || "Slack 멤버";
    mentioned.set(member.memberId, { ...member, displayName });
    return `@${displayName}`;
  }).replace(/[^\S\n]+/g, " ").trim();

  return { text, mentionedMembers: [...mentioned.values()], unresolvedMentionCount };
}
