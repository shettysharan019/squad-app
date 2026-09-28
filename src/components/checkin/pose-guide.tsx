import type { Pose } from "@/lib/db/schema";

/**
 * Knee-up outlines for the camera viewfinder and the empty photo slots. Drawn on a 3:4 grid
 * (300 × 400) with the head near the top and the knees at the bottom edge, then shown slightly
 * zoomed (`ZOOM`, from the top centre) so the body fills more of the frame and the bottom edge
 * falls just above the knees. Front and back are drawn as the right half and mirrored; the back
 * is a double-biceps flex whose fists reach nearly to the frame's edges.
 */
const ZOOM = 1.1;
const VIEW_BOX = `${(300 - 300 / ZOOM) / 2} 0 ${300 / ZOOM} ${400 / ZOOM}`;

const HALF =
  // head, ear, jaw
  "M150 34C167 34 178 46 178 64C181 63 184 66 183 72C182 78 179 81 176 81C174 90 169 97 163 100" +
  // neck into the trapezius and shoulder
  "C161 104 161 110 163 115C170 120 181 122 193 125C204 128 211 135 214 147" +
  // outer arm, elbow, forearm, hand
  "C217 160 216 176 217 194C218 212 221 226 222 240C223 258 225 274 226 290" +
  "C227 302 230 312 229 324C228 336 222 344 215 343C209 342 207 334 208 324" +
  // inner forearm and upper arm, up to the armpit
  "C209 312 208 300 207 288C205 270 203 254 202 240C201 222 200 204 199 186" +
  "C199 178 197 174 195 174C193 174 193 178 193 184" +
  // side of the chest, waist, hip, outer thigh to the knee
  "C192 198 190 212 189 226C188 242 190 256 193 270C196 284 198 300 197 318" +
  "C196 350 193 378 191 400";

/**
 * From behind in a double-biceps flex: upper arms out from the shoulders, fists curled in by the
 * head, a straight taper to the waist and the feet set apart.
 */
const FLEX =
  // head, ear, jaw, a short neck
  "M150 37C160 37 168 43 169 54C172 55 173 60 172 66C171 72 170 76 169 78C168 86 166 92 166 98" +
  "C165 102 165 105 166 107" +
  // trapezius, the deltoid, the biceps peak along the top of the upper arm to the crook of the elbow
  "C174 110 186 100 197 97C208 94 216 100 224 99C227 90 236 86 241 94" +
  // inner forearm up to the fist, round the fist, outer forearm down to the elbow
  "C239 84 239 66 234 52C228 53 222 54 221 48C220 42 220 37 222 35C226 31 240 31 246 34" +
  "C249 36 250 42 249 47C256 58 268 70 274 82C278 90 280 100 277 107" +
  // the triceps along the underside of the upper arm, back to the armpit
  "C272 116 260 126 248 134C240 140 228 142 214 142" +
  // side of the back tapering to the waist, hip, outer thigh to the knee
  "C212 150 206 162 198 174C192 184 188 196 186 210C185 216 183 222 183 226" +
  "C184 238 198 250 205 264C211 278 215 294 215 312C215 334 212 370 211 400";

/** The flex's inside legs, set apart, one line from knee to knee through the crotch. */
const FLEX_LEGS = "M116 400C118 380 122 358 126 346C132 330 144 314 150 308C156 314 168 330 174 346C178 358 182 380 184 400";

/** The inside of both legs, one line from knee to knee through the crotch. */
const LEGS = "M141 400C140 370 141 340 144 318C145 312 147 308 150 308C153 308 155 312 156 318C159 340 160 370 159 400";

/** Facing right: back of the body on the left, the face in profile on the right. */
const SIDE_BODY =
  // back of the head, down the nape, upper back, the small of the back, glutes, back of the thigh
  "M148 34C131 34 119 47 119 65C119 78 124 88 131 95C134 100 134 107 132 114" +
  "C126 124 120 138 120 156C120 176 125 194 129 212C132 226 132 240 128 254" +
  "C123 268 119 284 121 300C123 316 129 330 131 346C133 364 131 384 130 400" +
  // the front, from the top of the head: forehead, nose, lips, chin, throat
  "M148 34C164 34 175 44 178 58C179 63 180 66 183 70C185 73 184 76 181 77" +
  "C181 80 182 82 181 85C181 88 181 91 180 94C179 98 175 100 170 100C167 100 165 102 164 105" +
  // chest, belly, hip, front of the thigh
  "C163 108 164 113 167 117C175 124 181 134 183 148C185 162 183 174 180 186" +
  "C178 198 179 210 182 224C185 240 184 256 179 270C176 280 177 290 179 302" +
  "C182 326 181 364 177 400";

/** The arm hanging at the side, inside the body's outline. */
const SIDE_ARM =
  "M140 138C136 160 137 188 139 214C141 244 145 278 149 306C151 322 152 334 156 342" +
  "C160 350 169 350 170 340C171 330 168 318 167 304C165 276 164 250 164 224" +
  "C164 200 168 176 167 152C166 140 160 130 151 130C146 130 142 133 140 138Z";

export function PoseGuide({ pose, className, strokeWidth = 2 }: { pose: Pose; className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox={VIEW_BOX} className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {pose === "side" ? (
        <>
          <path d={SIDE_BODY} vectorEffect="non-scaling-stroke" />
          <path d={SIDE_ARM} vectorEffect="non-scaling-stroke" />
        </>
      ) : pose === "back" ? (
        <>
          <path d={FLEX} vectorEffect="non-scaling-stroke" />
          <path d={FLEX} transform="matrix(-1 0 0 1 300 0)" vectorEffect="non-scaling-stroke" />
          <path d={FLEX_LEGS} vectorEffect="non-scaling-stroke" />
        </>
      ) : (
        <>
          <path d={HALF} vectorEffect="non-scaling-stroke" />
          <path d={HALF} transform="matrix(-1 0 0 1 300 0)" vectorEffect="non-scaling-stroke" />
          <path d={LEGS} vectorEffect="non-scaling-stroke" />
        </>
      )}
    </svg>
  );
}
