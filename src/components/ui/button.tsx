import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/buttonVariants"

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
       data-qoder-id="qel-comp-6c61a0c7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-comp-6c61a0c7&quot;,&quot;filePath&quot;:&quot;react-vite/src/components/ui/button.tsx&quot;,&quot;componentName&quot;:&quot;Unknown&quot;,&quot;elementRole&quot;:&quot;comp&quot;,&quot;loc&quot;:{&quot;line&quot;:42,&quot;column&quot;:7}}"/>
    )
  }
)
Button.displayName = "Button"

export { Button }
