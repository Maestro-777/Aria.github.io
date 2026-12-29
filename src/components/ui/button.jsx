import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "../../lib/utils";

const buttonVariants = cva("aria-button", {
  variants: {
    variant: {
      default: "aria-button-default",
      secondary: "aria-button-secondary",
      outline: "aria-button-outline",
      ghost: "aria-button-ghost",
    },
    size: {
      default: "aria-button-md",
      sm: "aria-button-sm",
      lg: "aria-button-lg",
      icon: "aria-button-icon",
      nav: "aria-button-nav",
    },
  },
  defaultVariants: { variant: "default", size: "default" },
});

const Button = React.forwardRef(({ className, variant, size, type = "button", ...props }, ref) => (
  <button ref={ref} type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
));
Button.displayName = "Button";

export { Button, buttonVariants };
