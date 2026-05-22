type WhatsAppPhoneMockupProps = {
    title: string;
    subtitle: string;
    message: string;
    footer?: string;
};

function renderMessageSegments(text: string) {
    return text.split(/(https?:\/\/[^\s]+)/g).map((segment, index) => {
        if (/^https?:\/\//.test(segment)) {
            return (
                <span key={`${segment}-${index}`} className="break-all text-[#027eb5] underline underline-offset-2">
                    {segment}
                </span>
            );
        }

        return <span key={`${segment}-${index}`}>{segment}</span>;
    });
}

export function WhatsAppPhoneMockup({ title, subtitle, message, footer = 'Type a message' }: WhatsAppPhoneMockupProps) {
    return (
        <div className="mx-auto w-full max-w-[22rem] rounded-[2.5rem] bg-[#0b1014] p-2 shadow-[0_24px_70px_-30px_rgba(0,0,0,0.7)] ring-1 ring-white/10">
            <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-[#111b21]">
                <div className="flex items-center justify-between bg-[#202c33] px-4 py-3 text-white">
                    <div className="flex items-center gap-3">
                        <div className="flex size-10 items-center justify-center rounded-full bg-[#374248] text-sm font-semibold text-[#d9fdd3]">
                            LP
                        </div>
                        <div>
                            <p className="text-sm font-medium">{title}</p>
                            <p className="text-xs text-white/65">{subtitle}</p>
                        </div>
                    </div>
                    <div className="text-[11px] text-white/55">WhatsApp</div>
                </div>

                <div className="min-h-[28rem] bg-[linear-gradient(180deg,rgba(17,27,33,0.92),rgba(17,27,33,0.78)),radial-gradient(circle_at_top_left,rgba(55,148,110,0.18),transparent_32%),radial-gradient(circle_at_bottom_right,rgba(10,119,145,0.18),transparent_28%)] p-4">
                    <div className="mb-4 flex justify-center">
                        <span className="rounded-full bg-white/12 px-3 py-1 text-[11px] text-white/70">Today</span>
                    </div>

                    <div className="ml-auto max-w-[85%] rounded-[1.4rem] rounded-tr-md bg-[#d9fdd3] px-4 py-3 text-[#111b21] shadow-sm">
                        <p className="whitespace-pre-wrap text-sm leading-6">{renderMessageSegments(message)}</p>
                        <div className="mt-2 flex items-center justify-end gap-1 text-[11px] text-[#667781]">
                            <span>11:42</span>
                            <span>✓✓</span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-3 bg-[#202c33] px-4 py-3 text-white/60">
                    <div className="flex-1 rounded-full bg-[#2a3942] px-4 py-2 text-sm">{footer}</div>
                    <div className="flex size-10 items-center justify-center rounded-full bg-[#00a884] text-sm font-semibold text-white">+</div>
                </div>
            </div>
        </div>
    );
}