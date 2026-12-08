"use client";

import Link from "next/link";
import { FiArrowRight, FiZap, FiUsers, FiGlobe } from "react-icons/fi";
import { useEffect } from "react";

// Dynamic title update for homepage
function usePageTitle() {
	useEffect(() => {
		document.title = "PlayClassix — Classic Online Games for Everyone";
	}, []);
}

const features = [
	{ icon: FiZap, title: "Instant Play", desc: "No downloads — play right in your browser" },
	{ icon: FiUsers, title: "Multiplayer", desc: "Challenge friends in real-time" },
	{ icon: FiGlobe, title: "Free Forever", desc: "No sign-ups, no paywalls" },
];

export default function Home() {
	usePageTitle();
	
	return (
		<div className="min-h-[calc(100vh-3.5rem)] flex flex-col">
			{/* Hero section */}
			<section className="relative flex-1 flex items-center overflow-hidden">
				{/* Background: subtle brand tint only. (The faded Memory Match banner
				    that sat here showed its own text through the headline.) */}
				<div className="absolute inset-0 -z-10 bg-linear-to-br from-brand-muted via-transparent to-accent-muted" />

				{/* Dot grid, like a game board, fading out towards the edges. */}
				<div
					aria-hidden="true"
					className="absolute inset-0 -z-10 opacity-40 dark:opacity-25"
					style={{
						backgroundImage: "radial-gradient(var(--brand) 1px, transparent 1.5px)",
						backgroundSize: "28px 28px",
						maskImage: "radial-gradient(ellipse 70% 60% at 50% 45%, black 20%, transparent 75%)",
						WebkitMaskImage: "radial-gradient(ellipse 70% 60% at 50% 45%, black 20%, transparent 75%)",
					}}
				/>

				{/* Two soft brand-coloured glows in opposite corners. */}
				<div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
					<div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-brand opacity-20 blur-3xl" />
					<div className="absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-accent opacity-20 blur-3xl" />
				</div>

				<div className="mx-auto max-w-5xl px-4 py-20 sm:px-6 lg:px-8 text-center">
					{/* Logo */}
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img
						src="/assets/logos/logo-icon-only.svg"
						alt="PlayClassix"
						className="mx-auto w-24 h-24 sm:w-28 sm:h-28 mb-8 drop-shadow-lg rounded-2xl"
					/>

					<h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-text-primary leading-tight">
						Classic games,{" "}
						<span className="text-brand-text">modern fun.</span>
					</h1>

					<p className="mt-4 mx-auto max-w-2xl text-lg sm:text-xl text-text-secondary leading-relaxed">
						Play your favourite classic games online with friends — Memory Match, Tic Tac Toe, Snake and more — free in your browser.
					</p>

					{/* CTA buttons */}
					<div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
						<Link
							href="/games"
							className="inline-flex items-center gap-2.5 rounded-xl bg-brand px-8 py-3.5 text-base font-semibold text-text-inverse hover:bg-brand-hover transition-all duration-200 active:scale-[0.97]"
							style={{ boxShadow: "var(--shadow-brand)" }}
						>
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img src="/assets/ui/btn-play-32.png" alt="" className="w-5 h-5" />
							Browse Games
							<FiArrowRight className="w-4 h-4" />
						</Link>
					</div>

					{/* Features. Phones: one line of small pills (icon + title).
					    From sm up: three boxes with the description. */}
					<div className="mt-10 sm:mt-14 flex flex-wrap justify-center gap-1.5 sm:grid sm:grid-cols-3 sm:gap-6 max-w-3xl mx-auto">
						{features.map((f) => (
							<div
								key={f.title}
								className="flex items-center gap-1 rounded-full px-2.5 py-1.5 sm:flex-col sm:gap-2 sm:rounded-xl sm:p-5 bg-surface border border-surface-border transition-shadow hover:shadow-md"
								style={{ boxShadow: "var(--shadow-sm)" }}
							>
								<div className="sm:p-2.5 rounded-lg sm:bg-brand-muted">
									<f.icon className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-brand-text" />
								</div>
								<h3 className="text-[11px] sm:text-sm font-semibold sm:font-bold text-text-primary whitespace-nowrap">{f.title}</h3>
								<p className="hidden sm:block text-xs text-text-tertiary leading-relaxed">{f.desc}</p>
							</div>
						))}
					</div>
				</div>
			</section>

		</div>
	);
}
