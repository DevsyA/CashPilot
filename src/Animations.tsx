import { useEffect, useRef } from 'react';
import type { AnimationType } from './GameContextCore';
import './Animations.css';

interface Props {
    type: AnimationType;
}

export function Animations({ type }: Props) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    // Confetti effect
    useEffect(() => {
        if (type !== 'confetti') return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        const colors = ['#e0b04f', '#f3d58a', '#63c98f', '#9fe0b8', '#ee7b63', '#7fb7e6', '#e9efe8'];
        const particles: { x: number; y: number; w: number; h: number; vx: number; vy: number; color: string; rot: number; vr: number }[] = [];

        for (let i = 0; i < 260; i++) {
            particles.push({
                x: Math.random() * canvas.width,
                y: -20 - Math.random() * canvas.height * 0.5,
                w: 4 + Math.random() * 6,
                h: 8 + Math.random() * 12,
                vx: (Math.random() - 0.5) * 4,
                vy: 1.4 + Math.random() * 3.8,
                color: colors[Math.floor(Math.random() * colors.length)],
                rot: Math.random() * Math.PI * 2,
                vr: (Math.random() - 0.5) * 0.2,
            });
        }

        let frame = 0;
        const maxFrames = 600;
        const animate = () => {
            if (frame >= maxFrames) return;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            for (const p of particles) {
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.022;
                p.rot += p.vr;
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.fillStyle = p.color;
                ctx.globalAlpha = Math.max(0, 1 - frame / maxFrames);
                ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
                ctx.restore();
            }
            frame++;
            requestAnimationFrame(animate);
        };
        animate();
    }, [type]);

    if (type === 'confetti') {
        return <canvas ref={canvasRef} className="anim-canvas" />;
    }

    if (type === 'coins') {
        return (
            <div className="anim-overlay">
                {Array.from({ length: 20 }).map((_, i) => (
                    <div
                        key={i}
                        className="coin"
                        style={{
                            left: `${10 + Math.random() * 80}%`,
                            animationDelay: `${Math.random() * 1.5}s`,
                            animationDuration: `${1.5 + Math.random() * 1}s`,
                        }}
                    >
                        💰
                    </div>
                ))}
            </div>
        );
    }

    if (type === 'shimmer') {
        return <div className="anim-shimmer" />;
    }

    if (type === 'vortex') {
        return (
            <div className="vortex-overlay" aria-hidden="true">
                <div className="vortex-ring ring-one" />
                <div className="vortex-ring ring-two" />
                <div className="vortex-ring ring-three" />
                <div className="vortex-core">
                    <span>Скоростная дорожка</span>
                </div>
            </div>
        );
    }

    return null;
}
