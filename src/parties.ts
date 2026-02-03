export interface Party {
    id: string;
    number: number;
    name: string;
    color: string;
}

const COLORS = [
    "#EF4444", "#F59E0B", "#10B981", "#3B82F6", "#6366F1", "#8B5CF6", "#EC4899",
    "#F43F5E", "#FB923C", "#FACC15", "#4ADE80", "#60A5FA", "#818CF8", "#A78BFA",
    "#F472B6", "#FB7185", "#FDBA74", "#FEF08A", "#86EFAC", "#93C5FD", "#A5B4FC",
    "#C4B5FD", "#F9A8D4", "#FDA4AF"
];

export function parseParties(content: string): Party[] {
    const lines = content.split("\n").filter(line => line.trim() !== "");
    return lines.map((line, index) => {
        const match = line.match(/เบอร์\s+(\d+)\s+(.+)/);
        if (match) {
            return {
                id: `p${match[1]}`, // Use p + number as ID for URL query params
                number: parseInt(match[1]),
                name: match[2].trim(),
                color: COLORS[index % COLORS.length]
            };
        }
        return null;
    }).filter((p): p is Party => p !== null);
}
