import type { Architecture, ImpactAnalysis, ProofReport, RequirementSpec, SimulationResult, VerificationResult } from './contracts';

export function buildReport(args: {
  requirement: string;
  spec: RequirementSpec;
  architecture: Architecture;
  impact: ImpactAnalysis;
  verification: VerificationResult;
  simulations: SimulationResult[];
}): ProofReport {
  const passed = args.simulations.filter((s) => s.status === 'PASS').length;
  const risky = args.simulations.filter((s) => s.riskDetected).length;

  const assumptions = [...new Set([...args.spec.assumptions, ...args.architecture.assumptions])];
  const risks = [...new Set(args.architecture.risks)];

  const confidence = Math.min(
    0.98,
    (args.spec.confidence * 0.3 +
      (args.verification.checks.filter((c) => c.status === 'PASS').length /
        Math.max(1, args.verification.checks.length)) *
        0.4 +
      (args.simulations.length ? passed / args.simulations.length : 0) * 0.3),
  );

  return {
    generatedAt: new Date().toISOString(),
    requirement: args.requirement,
    spec: args.spec,
    architecture: args.architecture,
    impact: args.impact,
    verification: args.verification,
    simulations: args.simulations,
    assumptions,
    risks,
    confidence,
  };
}
