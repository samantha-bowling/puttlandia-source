import animate from "tailwindcss-animate";
import { COLOR, FONT_SIZE, LAYER, RADIUS } from "./src/design/tokens.js";

/** @type {import('tailwindcss').Config} */
export default {
    darkMode: ["class"],
    content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
  	// The usual breakpoints, plus three of the game's own. `roomy` is a phone wider than the smallest (380px and
  	// up): labels that are cut short at 320px get their full size there. `short` is a phone with little height
  	// (small or landscape): the menu tightens up to keep the hole in view. They are named rather than written
  	// as min-[380px]: Tailwind turns arbitrary min-width variants off once a screen is a raw media query, so
  	// those classes were silently doing nothing. Listed smallest first, so a wider breakpoint wins.
  	screens: {
  		roomy: '380px',
  		sm: '640px',
  		md: '768px',
  		lg: '1024px',
  		xl: '1280px',
  		'2xl': '1536px',
  		short: { raw: '(max-height: 700px)' },
  		// A phone on its side: wide and very short. Puttington's keys move to the corners there (owner, 2026-11-23).
  		flat: { raw: '(orientation: landscape) and (max-height: 520px)' },
  	},
  	extend: {
  		opacity: Object.fromEntries(Array.from({ length: 101 }, (_, i) => [i, `${i / 100}`])),
  		fontSize: FONT_SIZE,
  		zIndex: LAYER,
  		borderRadius: {
  			...RADIUS,
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		colors: {
  			// Puttlandia game palette. Ink, paper, dim and lip are CSS variables so high-contrast mode can swap them.
  			ink: 'rgb(var(--pl-ink) / <alpha-value>)',
  			paper: 'rgb(var(--pl-paper) / <alpha-value>)',
  			dim: 'rgb(var(--pl-dim) / <alpha-value>)',
  			lip: 'rgb(var(--pl-lip) / <alpha-value>)',
  			gold: { DEFAULT: COLOR.gold, lip: COLOR.goldLip },
  			turf: { DEFAULT: COLOR.turf, dark: COLOR.turfDark },
  			pop: { DEFAULT: COLOR.pop, deep: COLOR.popDeep },
  			tint: COLOR.tint,
  			sky: COLOR.sky,
  			photo: COLOR.photo,
  			'ink-deep': COLOR.inkDeep,
  			'ink-soft': COLOR.inkSoft,
  			dash: COLOR.dash,
  			crate: { DEFAULT: COLOR.crate, lip: COLOR.lipCrate },
  			// A district's landmark plaque (src/components/game/district/PrintCard.jsx): brass on the log book's red cloth.
  			gilt: { DEFAULT: COLOR.gilt, rule: COLOR.giltRule },
  			cloth: { DEFAULT: COLOR.bookCloth, deep: COLOR.bookClothDeep, lip: COLOR.bookClothLip },
  			'switch-off': COLOR.switchOff,
  			news: 'rgb(var(--pl-news) / <alpha-value>)',
  			letter: 'rgb(var(--pl-letter) / <alpha-value>)',
  			airmail: COLOR.airmail,
  			pen: COLOR.pen,
  			ruled: COLOR.ruled,
  			// The Docket's desk and the letters' baize: variables, so high contrast reaches them.
  			manila: { DEFAULT: 'rgb(var(--pl-manila) / <alpha-value>)', ink: 'rgb(var(--pl-manila-ink) / <alpha-value>)' },
  			baize: { DEFAULT: 'rgb(var(--pl-baize) / <alpha-value>)', on: 'rgb(var(--pl-on-baize) / <alpha-value>)' },
  			// Behind a sheet or dialog. Built on ink's variable, so high contrast reaches it.
  			scrim: 'rgb(var(--pl-ink) / 0.65)',
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
  		fontFamily: {
  			heading: ['var(--font-heading)'],
  			body: ['var(--font-body)'],
  			display: ['var(--font-display)'],
  			mono: ['var(--font-mono)'],
  			news: ['var(--font-news)'],
  			masthead: ['var(--font-masthead)'],
  			hand: ['var(--font-hand)']
  		},
  		boxShadow: {
  			'lip-gold': `0 6px 0 ${COLOR.goldLip}`,
  			'lip-gold-sm': `0 4px 0 ${COLOR.goldLip}`,
  			lip: '0 4px 0 rgb(var(--pl-lip))',
  			'lip-mint': `0 4px 0 ${COLOR.lipMint}`,
  			'lip-ink': `0 4px 0 ${COLOR.inkDeep}`,
  			'lip-ink-sm': `0 3px 0 ${COLOR.inkDeep}`,
  			// Shelf boards and the gift ribbon at the prize counter.
  			'board-lilac': `0 5px 0 ${COLOR.lipLilac}`,
  			'board-mint': `0 5px 0 ${COLOR.lipMint}`,
  			'board-sky': `0 5px 0 ${COLOR.lipSky}`,
  			'board-sand': `0 5px 0 ${COLOR.dash}`,
  			'board-gold': `0 5px 0 ${COLOR.goldLip}`,
  			'board-crate': `0 5px 0 ${COLOR.lipCrate}`,
  			'lip-pop': `0 4px 0 ${COLOR.pop}`,
  			sheet: '0 -10px 30px rgb(31 27 77 / 0.18)',
  			// Paper lying on the counter (docs/paper-look.md): a soft shadow, as paper has no lip.
  			paper: '0 6px 14px rgb(var(--pl-ink) / 0.14)',
  			'paper-lift': '0 10px 24px rgb(var(--pl-ink) / 0.16)',
  			'paper-low': '0 2px 4px rgb(var(--pl-ink) / 0.18)'
  		},
  		keyframes: {
  			'pop-in': {
  				from: { opacity: '0', transform: 'translateY(8px) scale(0.96)' },
  				to: { opacity: '1', transform: 'translateY(0) scale(1)' }
  			},
  			'sheet-up': {
  				from: { transform: 'translateY(100%)' },
  				to: { transform: 'translateY(0)' }
  			},
  			'fade-in': {
  				from: { opacity: '0' },
  				to: { opacity: '1' }
  			},
  			// A keeper's greeting opening as they start to talk (src/components/game/shop/parts.jsx, Keeper): from no room
  			// at all, the counter's gap (gap-4) taken back with it, so it slides in rather than pops.
  			'speak-up': {
  				from: { opacity: '0', maxHeight: '0', marginBottom: '-1rem' },
  				to: { opacity: '1', maxHeight: '12rem', marginBottom: '0' }
  			},
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			}
  		},
  		animation: {
  			'pop-in': 'pop-in 0.22s cubic-bezier(0.2, 0.9, 0.3, 1.2) both',
  			'sheet-up': 'sheet-up 0.32s cubic-bezier(0.2, 0.9, 0.3, 1) both',
  			'fade-in': 'fade-in 0.2s ease-out both',
  			'speak-up': 'speak-up 0.28s ease-out both',
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out'
  		}
  	}
  },
  plugins: [animate],
}
