import type { ReactNode } from "react";
import type { GuideTopicId } from "../../guide/guideTypes";

export type OpenGuideTopic = (topicId: GuideTopicId) => void;

export function GuideTopicLink({
  topicId,
  onOpen,
  children = "Entenda este valor",
}: {
  topicId: GuideTopicId;
  onOpen: OpenGuideTopic;
  children?: ReactNode;
}) {
  const accessibleContext = typeof children === "string" ? children : "Entenda este assunto";

  return (
    <button
      type="button"
      className="guide-topic-link"
      aria-label={`${accessibleContext} no Guia e configurações`}
      data-topic-id={topicId}
      onClick={() => onOpen(topicId)}
    >
      {children}
    </button>
  );
}
