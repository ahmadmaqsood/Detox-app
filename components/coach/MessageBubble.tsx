import { Text, View } from "react-native";
import Animated, { FadeInDown, FadeInRight } from "react-native-reanimated";

import {
  coachStyles as styles,
  useCoachPalette,
  type CoachPalette,
} from "@/components/coach/styles";
import { Body, Caption } from "@/components/Typography";
import type { ChatMessage } from "@/lib/types";

function renderInlineBold(text: string, boldColor: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <Text key={i} style={{ fontWeight: "700", color: boldColor }}>
          {part.slice(2, -2)}
        </Text>
      );
    }
    return part;
  });
}

type ParsedBlock =
  | { type: "paragraph"; text: string; isIntro?: boolean }
  | { type: "step"; number: string; title?: string; body: string }
  | { type: "bullet"; text: string }
  | { type: "callout"; lines: string[] };

function parseCoachMessage(text: string): ParsedBlock[] {
  const rawLines = text.split("\n");
  const blocks: ParsedBlock[] = [];
  let hasSteps = false;

  for (let i = 0; i < rawLines.length; i++) {
    const trimmed = rawLines[i].trim();
    if (!trimmed) continue;

    // Callout / blockquote lines (prefixed with "> ")
    if (trimmed.startsWith(">")) {
      const content = trimmed.replace(/^>\s*/, "").trim();
      if (!content) continue;
      const last = blocks[blocks.length - 1];
      if (last && last.type === "callout") {
        last.lines.push(content);
      } else {
        blocks.push({ type: "callout", lines: [content] });
      }
      continue;
    }

    // Numbered step: "1. **Title** — body" or "1. **Title**: body" or "1. text"
    const numMatch = trimmed.match(/^(\d+)[.)]\s+(.*)$/);
    if (numMatch) {
      hasSteps = true;
      const stepNum = numMatch[1];
      const rest = numMatch[2].trim();

      const boldSplit = rest.match(/^\*\*([^*]+)\*\*\s*(?:[—–:\-]\s*)?(.*)$/);
      if (boldSplit) {
        blocks.push({
          type: "step",
          number: stepNum,
          title: boldSplit[1].trim(),
          body: boldSplit[2].trim(),
        });
      } else {
        const colonSplit = rest.match(/^([^:—–]{2,42})(?:\s*[—–:]\s+)(.+)$/);
        if (colonSplit) {
          blocks.push({
            type: "step",
            number: stepNum,
            title: colonSplit[1].trim(),
            body: colonSplit[2].trim(),
          });
        } else {
          blocks.push({
            type: "step",
            number: stepNum,
            body: rest,
          });
        }
      }
      continue;
    }

    // Bullet item: "• ..." or "- ..."
    const bulletMatch = trimmed.match(/^(?:•|-|\*)\s+(.*)$/);
    if (bulletMatch) {
      blocks.push({ type: "bullet", text: bulletMatch[1].trim() });
      continue;
    }

    blocks.push({ type: "paragraph", text: trimmed });
  }

  // Emphasize opening intro line when the card has numbered steps
  if (hasSteps && blocks.length > 0 && blocks[0].type === "paragraph") {
    blocks[0].isIntro = true;
  }

  return blocks;
}

function FormattedCoachBody({
  text,
  p,
}: {
  text: string;
  p: CoachPalette;
}) {
  const blocks = parseCoachMessage(text);

  return (
    <View style={{ gap: 10 }}>
      {blocks.map((block, idx) => {
        if (block.type === "step") {
          return (
            <View key={idx} style={styles.stepRow}>
              <View
                style={[styles.stepBadge, { backgroundColor: p.brandSoft }]}
              >
                <Text
                  style={[styles.stepBadgeText, { color: p.brandTextOnSoft }]}
                >
                  {block.number}
                </Text>
              </View>
              <View style={styles.stepContent}>
                {block.title ? (
                  <Body
                    variant="callout"
                    color={p.textPrimary}
                    style={{ fontWeight: "700", lineHeight: 21 }}
                  >
                    {block.title}
                  </Body>
                ) : null}
                {block.body ? (
                  <Body
                    variant="subhead"
                    color={block.title ? p.textSecondary : p.textPrimary}
                    style={{ lineHeight: 20 }}
                  >
                    {renderInlineBold(block.body, p.textPrimary)}
                  </Body>
                ) : null}
              </View>
            </View>
          );
        }

        if (block.type === "bullet") {
          return (
            <View
              key={idx}
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 8,
                paddingLeft: 2,
              }}
            >
              <Body
                variant="callout"
                color={p.brand}
                style={{ lineHeight: 21, fontWeight: "700" }}
              >
                •
              </Body>
              <Body
                variant="subhead"
                color={p.textSecondary}
                style={{ flex: 1, lineHeight: 21 }}
              >
                {renderInlineBold(block.text, p.textPrimary)}
              </Body>
            </View>
          );
        }

        if (block.type === "callout") {
          return (
            <View
              key={idx}
              style={[styles.calloutBox, { backgroundColor: p.calloutBg }]}
            >
              <Body
                variant="subhead"
                color={p.calloutText}
                style={{ fontWeight: "600", lineHeight: 20 }}
              >
                {renderInlineBold(block.lines.join(" "), p.calloutText)}
              </Body>
            </View>
          );
        }

        return (
          <Body
            key={idx}
            variant="callout"
            color={p.textPrimary}
            style={{
              fontWeight: block.isIntro ? "700" : "400",
              lineHeight: 22,
            }}
          >
            {renderInlineBold(block.text, p.textPrimary)}
          </Body>
        );
      })}
    </View>
  );
}

export function MessageBubble({
  message,
  index,
}: {
  message: ChatMessage;
  index: number;
}) {
  const p = useCoachPalette();
  const isUser = message.sender === "user";
  const time = new Date(message.timestamp).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <Animated.View
      entering={
        isUser
          ? FadeInRight.delay(index < 2 ? index * 80 : 0)
              .springify()
              .damping(16)
          : FadeInDown.delay(index < 2 ? index * 80 : 0)
              .springify()
              .damping(16)
      }
      style={[
        styles.bubbleRow,
        isUser ? styles.bubbleRowUser : styles.bubbleRowCoach,
      ]}
    >
      <View
        style={[
          styles.bubble,
          isUser
            ? [styles.bubbleUser, { backgroundColor: p.brand }]
            : [
                styles.bubbleCoach,
                {
                  backgroundColor: p.surface,
                  borderColor: p.surfaceBorder,
                },
              ],
        ]}
      >
        {isUser ? (
          <Body
            variant="callout"
            color={p.userText}
            style={{ fontWeight: "600", lineHeight: 21 }}
          >
            {message.text}
          </Body>
        ) : (
          <FormattedCoachBody text={message.text} p={p} />
        )}
        <Caption
          variant="caption2"
          color={isUser ? p.userTime : p.textMuted}
          style={styles.bubbleTime}
        >
          {time}
        </Caption>
      </View>
    </Animated.View>
  );
}
