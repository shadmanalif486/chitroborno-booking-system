import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useSpring, useMotionValue } from "framer-motion";
import { Camera } from "lucide-react";

export default function CustomCursor() {
  const [isHovering, setIsHovering] = useState(false);
  const [isTextHovering, setIsTextHovering] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const springConfig = { damping: 20, stiffness: 1500, mass: 0.05 };
  const cursorX = useSpring(mouseX, springConfig);
  const cursorY = useSpring(mouseY, springConfig);

  useEffect(() => {
    const moveMouse = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      if (!isVisible) setIsVisible(true);
    };

    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const isClickable = 
        target.tagName === 'A' || 
        target.tagName === 'BUTTON' || 
        target.closest('a') || 
        target.closest('button') ||
        target.classList.contains('cursor-pointer');
      
      const textTags = ['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'SPAN', 'LI', 'LABEL', 'STRONG', 'EM', 'I', 'B'];
      const isText = textTags.includes(target.tagName);
      
      setIsHovering(!!isClickable);
      setIsTextHovering(!!isText && !isClickable);
    };

    window.addEventListener("mousemove", moveMouse);
    window.addEventListener("mouseover", handleMouseOver);

    return () => {
      window.removeEventListener("mousemove", moveMouse);
      window.removeEventListener("mouseover", handleMouseOver);
    };
  }, [isVisible, mouseX, mouseY]);

  if (!isVisible) return null;

  return typeof document !== 'undefined' ? createPortal(
    <motion.div
      style={{
        position: "fixed",
        left: 0,
        top: 0,
        translateX: cursorX,
        translateY: cursorY,
        pointerEvents: "none",
        zIndex: 1000000,
      }}
      className="hidden md:block"
    >
      <motion.div
        animate={{
          scale: isHovering ? 1.5 : isTextHovering ? 1.2 : 1,
          rotate: isHovering ? 15 : 0,
        }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className="relative -left-1/2 -top-1/2 flex items-center justify-center"
      >
        {/* Outer Glow */}
        <motion.div
          animate={{
            scale: isHovering || isTextHovering ? [1, 1.2, 1] : 1,
            opacity: isHovering || isTextHovering ? [0.2, 0.4, 0.2] : 0,
          }}
          transition={{ repeat: Infinity, duration: 1.5 }}
          className="absolute w-8 h-8 bg-orange-500 rounded-full blur-xl"
        />
        
        {/* Camera Icon */}
        <div className={`p-1.5 rounded-full transition-colors duration-300 ${isHovering || isTextHovering ? 'bg-orange-500 text-white' : 'bg-white/10 backdrop-blur-md text-orange-500 border border-white/20'}`}>
          <Camera size={isHovering ? 18 : isTextHovering ? 16 : 14} strokeWidth={2.5} />
        </div>

        {/* Click Indicator */}
        {isHovering && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="absolute -bottom-6 whitespace-nowrap text-[9px] font-bold uppercase tracking-widest text-orange-500 bg-black/80 px-2 py-0.5 rounded border border-orange-500/30"
          >
            Click to Capture
          </motion.div>
        )}
      </motion.div>
    </motion.div>,
    document.body
  ) : null;
}
