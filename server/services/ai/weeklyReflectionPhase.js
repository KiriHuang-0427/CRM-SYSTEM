const REFLECTION_PHASES = {
  DIVERGENT_SCAN: 'divergent_scan',
  FOCUSED_DEEPENING: 'focused_deepening',
  CONVERGENT_ACTION: 'convergent_action',
};

function countNonEmptyUserTurns(conversation) {
  return (conversation || []).filter((message) => (
    message?.role === 'user' && typeof message.content === 'string' && message.content.trim()
  )).length;
}

function getReflectionPhase(conversation) {
  const userTurns = countNonEmptyUserTurns(conversation);
  if (userTurns === 0) return REFLECTION_PHASES.DIVERGENT_SCAN;
  if (userTurns === 1) return REFLECTION_PHASES.FOCUSED_DEEPENING;
  return REFLECTION_PHASES.CONVERGENT_ACTION;
}

function getReflectionPromptInstructions(phase) {
  if (phase === REFLECTION_PHASES.FOCUSED_DEEPENING) {
    return '围绕用户刚才选择的同一主题继续追问，结合具体客户或事件，追问判断依据、证据或重复出现的模式。不要换题。';
  }
  if (phase === REFLECTION_PHASES.CONVERGENT_ACTION) {
    return '把已经出现的洞察收敛为一项可衡量的下周行动，明确对象、动作和完成标准。';
  }
  return '基于已验证的周报素材，提供2-3个不同且具体的反思切入点，供用户选择。';
}

module.exports = { REFLECTION_PHASES, countNonEmptyUserTurns, getReflectionPhase, getReflectionPromptInstructions };
