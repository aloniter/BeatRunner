#!/usr/bin/env node
import { readdirSync, statSync, writeFileSync } from 'fs';
import { join, basename, extname } from 'path';

const MUSIC_DIR = join(process.cwd(), 'Music');
const OUTPUT = join(MUSIC_DIR, 'manifest.json');
const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg'];

function deriveDisplayName(filename) {
    let name = basename(filename, extname(filename));
    // Replace dashes and underscores with spaces
    name = name.replace(/[-_]+/g, ' ');
    // Strip leading uploader slug (word containing digits, like "chathura01")
    name = name.replace(/^\S*\d+\S*\s+/, '');
    // Trim trailing numeric IDs (4+ digits)
    name = name.replace(/\s+\d{4,}$/, '');
    // Remove redundant BPM references (e.g., "128 bpm", "128")
    name = name.replace(/\b\d{2,3}\s*bpm\b/gi, '');
    // Remove standalone small numbers (1-4 digits) at word boundaries
    name = name.replace(/\b\d{1,3}\b/g, '');
    // Collapse multiple spaces
    name = name.replace(/\s{2,}/g, ' ');
    // Title-case each word
    name = name.replace(/\b\w/g, c => c.toUpperCase());
    return name.trim();
}

const files = readdirSync(MUSIC_DIR)
    .filter(f => AUDIO_EXTENSIONS.includes(extname(f).toLowerCase()))
    .sort();

if (files.length === 0) {
    console.error('No audio files found in Music/');
    process.exit(1);
}

const manifest = {
    bpm: 128,
    tracks: files.map(f => ({
        file: `Music/${f}`,
        name: deriveDisplayName(f),
        size: statSync(join(MUSIC_DIR, f)).size
    }))
};

writeFileSync(OUTPUT, JSON.stringify(manifest, null, 2));
console.log(`Generated Music/manifest.json with ${manifest.tracks.length} tracks:`);
manifest.tracks.forEach((t, i) => console.log(`  ${i + 1}. ${t.name} (${(t.size / 1024 / 1024).toFixed(1)} MB)`));
