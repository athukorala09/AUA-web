import { cloneElement, isValidElement } from "react";
import { useLanguage } from "./LanguageContext";

const TRANSLATABLE_PROPS = ["placeholder", "title", "aria-label"];

function shouldSkipProps(props) {
  if (props.translate === "no" || props["data-no-translate"] !== undefined) {
    return true;
  }
  const className = props.className;
  return (
    typeof className === "string" &&
    className.split(/\s+/).includes("notranslate")
  );
}

function shouldSkip(node) {
  if (!isValidElement(node)) return false;
  return shouldSkipProps(node.props || {});
}

function transform(node, t, skip = false) {
  if (
    node === null ||
    node === undefined ||
    typeof node === "boolean" ||
    typeof node === "number"
  ) {
    return node;
  }

  if (typeof node === "string") {
    return skip ? node : t(node);
  }

  if (Array.isArray(node)) {
    return node.map((child) => transform(child, t, skip));
  }

  if (!isValidElement(node)) {
    return node;
  }

  const skipChildren = skip || shouldSkip(node);
  const children = transform(node.props.children, t, skipChildren);
  const props = { ...node.props };

  if (!skipChildren) {
    TRANSLATABLE_PROPS.forEach((name) => {
      if (typeof props[name] === "string") {
        props[name] = t(props[name]);
      }
    });
  }

  return cloneElement(node, props, children);
}

export default function withTranslate(Component) {
  function LocalizedComponent(props) {
    const { t } = useLanguage();
    const rendered = Component(props);
    return shouldSkipProps(props) ? rendered : transform(rendered, t);
  }

  LocalizedComponent.displayName = `withTranslate(${
    Component.displayName || Component.name || "Component"
  })`;

  return LocalizedComponent;
}
