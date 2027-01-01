import { Component, type ReactNode } from "react";

import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

interface ToolErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

export class ToolErrorBoundary extends Component<ToolErrorBoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    logger.error(`Failed to render a tool: ${error.message}`);
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}
