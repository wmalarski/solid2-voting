import type { JSX } from "@solidjs/web";
import { render } from "@solidjs/web";
import { captureArtifact, expectNoDiagnostics } from "@solidjs/diagnostics";
import axe from "axe-core";
import { expect } from "vite-plus/test";

export function mountComponent(view: () => JSX.Element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const dispose = render(view, container);
  return {
    container,
    dispose: () => {
      dispose();
      container.remove();
    },
  };
}

export async function captureScenario(
  file: string,
  name: string,
  scenario: () => void | Promise<void>,
): Promise<void> {
  const { artifact } = await captureArtifact(scenario, { scenario: `${file}: ${name}` });
  expect(artifact.diagnostics, `[${file}] ${name}`).toEqual([]);
  expectNoDiagnostics(artifact);
}

export async function expectAccessible(container: Element): Promise<void> {
  const results = await axe.run(container);
  const violations = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.map((node) => ({
      target: node.target,
      summary: node.failureSummary,
    })),
  }));
  expect(violations).toEqual([]);
}

export function expectUniqueIdsAndLabelAssociations(container: Element): void {
  const elementsWithId = [...container.querySelectorAll<HTMLElement>("[id]")];
  const ids = elementsWithId.map((element) => element.id);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  expect(duplicates, `Duplicate ids: ${duplicates.join(", ")}`).toEqual([]);

  const labels = [...container.querySelectorAll<HTMLLabelElement>("label[for]")];
  for (const label of labels) {
    const target = container.querySelector(`#${CSS.escape(label.htmlFor)}`);
    expect(target, `label for="${label.htmlFor}" has no target`).not.toBeNull();
  }

  const controls = [...container.querySelectorAll("input, textarea, select")];
  for (const control of controls) {
    if (control instanceof HTMLInputElement && control.type === "hidden") {
      continue;
    }
    const controlLabels = getControlLabels(control);
    const hasAssociatedLabel = controlLabels !== null && controlLabels.length > 0;
    const hasAriaLabel =
      control.hasAttribute("aria-label") || control.hasAttribute("aria-labelledby");
    expect(
      hasAssociatedLabel || hasAriaLabel,
      `${control.tagName.toLowerCase()} name="${control.getAttribute("name") ?? ""}" id="${control.id}" has no accessible label`,
    ).toBe(true);
  }
}

function getControlLabels(control: Element): NodeListOf<HTMLLabelElement> | null {
  if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) {
    return control.labels;
  }
  if (control instanceof HTMLSelectElement) {
    return control.labels;
  }
  return null;
}

export function getOpenDialog(container: Element): HTMLDialogElement {
  const dialog = container.querySelector<HTMLDialogElement>("dialog[open]");
  if (!dialog) {
    throw new Error("Expected an open dialog");
  }
  return dialog;
}

export function queryRequired<T extends Element>(root: Element, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Expected to find element matching ${selector}`);
  }
  return element;
}

export function findButton(root: Element, text: string): HTMLButtonElement {
  const button = [...root.querySelectorAll<HTMLButtonElement>("button")].find((candidate) =>
    candidate.textContent?.trim().includes(text),
  );
  if (!button) {
    throw new Error(`Expected to find button containing ${text}`);
  }
  return button;
}

export function expectInvalidField(root: Element, control: Element, message: string): void {
  expect(control.getAttribute("aria-invalid")).toBe("true");
  const describedBy = control.getAttribute("aria-describedby");
  expect(describedBy).toBeTruthy();
  const error = root.querySelector(`#${CSS.escape(describedBy ?? "")}`);
  expect(error?.textContent).toBe(message);
}

export function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}
