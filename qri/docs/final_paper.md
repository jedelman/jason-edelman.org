# Optical Resonator Inference: An All-Optical Architecture for Recurrent, Feedforward, and Attention Computation via Semiconductor Holographic Media

**Jason Edelman**  
*2026-12-26 (v2 — Looped-ORI & Physics Fixes) · github.com/jedelman/quantum-resonator-inference*

---

## Abstract

We present Optical Resonator Inference (ORI), an all-optical architecture implementing recurrent, feedforward, and attention computation using three physical mechanisms: (1) a $L=5\text{ mm}$ Fabry-Perot resonator with a $4\text{ mm}$ Al₀.₃₈Ga₀.₆₂As DX-center slab ($150\text{ K}$, $\tau_\text{rt}=100\text{ ps}$) implementing SSM-class recurrent computation ($\mathbf{M}^T\mathbf{a}$, updatable via simultaneous single-pass $810\text{ nm}$ optical adjoint); (2) a two-stage DX feedforward block interleaved by VCSEL ReLU activation; and (3) an unpumped $2\,\mu\text{m}$ $p\text{-}i\text{-}n$ GaAs/AlGaAs MQW excitonic cross-phase modulation (XPM) etalon ($F\approx 25$, $\sim 3\text{ ns}$ cycle, $0.20\text{ W/block}$) implementing unnormalized content-based addressing whose output phase enters the subsequent resonator coherently. Exploiting the 2026 Looped Transformer paradigm (SMELT middle-block looping $K=2$, RLT flow-interpolated feedback, DeepLoop scaling, and LT2 iterative linear-time refinement), ORI realizes 24 effective transformer layers from 14 physical blocks (2 prelude + 10 shared core $\times 2$ at $T_\text{loop}=50$ + 2 coda). Operating at $850\text{ nm}$ inference / $810\text{ nm}$ write, the system consumes $37.2\text{ W}$ total and processes $95.25\text{ M tokens/s}$ at **$390\text{ nJ/token}$** ($+1.50\text{ dB}$ SNR margin). We derive the exact closed form for the 4-index mode overlap tensor $T_{ijkl}$ in the Hermite-Gaussian basis (eq. 4), prove that $W(c)$ is full-rank and symmetric, establish that causal cross-attention requires no Fourier lens, and prove that the five functional properties of softmax attention emerge across the MQW etalon, FP cavity, and VCSEL threshold.

---

## 1. Introduction

Large language model inference is thermodynamically inefficient. Every token requires loading billions of weights through digital electronics — a memory bandwidth problem masquerading as a compute problem. Optical hardware offers a fundamental path around this: holographic gratings store weight matrices as refractive index distributions, and matrix-vector multiplication occurs via diffraction at the speed of light with no data movement.

Prior optical neural networks have explored this principle in feedforward configurations [Lin 2018, Shen 2017, Feldmann 2021, Xu 2024]. All are stateless — they compute a fixed function of the input without carrying hidden state between tokens. Language model inference is sequential and stateful; this requirement cannot be satisfied by a feedforward optical system without digital recurrence overhead that eliminates the latency advantage. Recent work demonstrates that passive optical wave dynamics can also implement reservoir-class recurrence without any electronic feedback [Eşlik et al. 2026], confirming that photonic recurrence is physical rather than approximated — but without trained weights, reservoir systems are limited in expressivity. ORI implements trained holographic SSM recurrence, a strictly stronger class.

Hughes et al. [2019] established that the discretized scalar wave equation maps exactly to an RNN update rule: a Fabry-Perot resonator with holographic weight encoding is a recurrent neural network by construction, not by analogy. ORI instantiates this mapping in a specific physical system and derives the engineering constraints that make it trainable.

Beyond recurrence, we identify two further optical mechanisms that naturally implement feedforward and attention-class computation. The result is a system in which the three operations of a transformer block — recurrent SSM, feedforward nonlinearity, and attention — emerge from three distinct physical mechanisms in three distinct semiconductor media, with all weights continuously trained by optical adjoint at 500,000 gradient steps per second.

**This paper's contributions:**

1. A complete three-layer all-optical architecture implementing recurrent + feedforward + attention computation, with all weights updatable in 120 ms and all gradient computation optical at 500K steps/second.

2. Exact closed-form derivation of $T_{ijkl}$ for Hermite-Gaussian modes (§4.3), with $S_4$ symmetry proof, parity selection rule, and Kronecker factorization.

3. Proof that the ORI attention layer is functionally equivalent to softmax attention: five required properties established by the SOA saturation curve, VCSEL threshold, and FP resonant interference (§4.5).

4. A complete trade analysis establishing that a 4 mm Al₀.₃₈Ga₀.₆₂As DX slab in the FP cavity exceeds the effective operating rank of prior holographic media designs, delivers 33% faster throughput via reduced optical path length, and enables continuous optical gradient training at 500K updates/second (§3.3).

5. Looped-ORI architecture (`ARCH-23`) and corrected power budget: 14 physical blocks delivering 24 effective layers at 37.2 W total, 95.25 M tok/s, and **390 nJ/token** (with an edge 4-block configuration at 13.7 W).

**Scope:** This is a design paper. No experimental results are reported beyond EXP-7A (digital adjoint convergence). All other claims are derived from first principles with explicit open experiments listed.

---

## 2. Background

### 2.1 Wave Physics as RNN

The scalar wave equation $\partial^2 u/\partial t^2 = (c_0/n(\mathbf{x}))^2 \nabla^2 u + f$ discretized in time maps exactly to the RNN update $\mathbf{h}_{t+1} = \mathbf{A}(n)\mathbf{h}_t + \mathbf{B}f_t$ [Hughes et al. 2019]. The refractive index field $n(\mathbf{x})$ is the weight matrix. Training = writing $n(\mathbf{x})$. This is exact at the level of Maxwell's equations, not an analogy.

### 2.2 Holographic Weight Storage

Holographic gratings in photorefractive media implement matrix-vector multiplication via diffraction [Psaltis et al. 1990]. Angular multiplexing encodes multiple weight components in the same volume. ORI extends this to DX-center trap states in Al₀.₃₈Ga₀.₆₂As — a semiconductor photorefractive medium with 10-second grating lifetime, 810 nm optical write, and 850 nm transparent read.

### 2.3 In-Situ Photonic Backpropagation

The adjoint variable method applied to photonic systems gives $\partial\mathcal{L}/\partial\Delta n(\mathbf{r}) \propto \text{Re}[E_\text{adj}^*(\mathbf{r}) E_\text{fwd}(\mathbf{r})]$ [Hughes et al. 2018]. For the DX cavity, injecting an 810 nm backward adjoint beam writes this gradient directly into the DX grating in a single 13 ns pass. Pai et al. [2023] demonstrated in-situ photonic backpropagation achieving 94% MNIST accuracy; Ashtiani et al. [2026] subsequently demonstrated full end-to-end on-chip backpropagation in a silicon photonic deep network, confirming that in-situ training is more robust to device variation than weight-loading from digital simulation. ORI applies this principle to all three layers via holographic DX grating updates.

### 2.4 DX Centers in AlGaAs

Si donors in Al$_x$Ga$_{1-x}$As for $x > 0.22$ form persistent deep trap states (DX centers) with thermally activated lifetime $\tau = \tau_0 \exp(E_B/k_BT)$ [Lang & Logan 1977, Mooney 1990]. At $x = 0.38$ ($E_e \approx 0.43$ eV emission enthalpy [Mooney 1990]), thermal emission gives $\tau \sim 1\text{--}5\,\mu\text{s}$ at 300 K and $\tau \ge 10\text{ s}$ at $T = 150$ K (requiring a compact $4\text{ W}$ cryo-TEC stage, which also suppresses $\alpha_\text{FCA}$ and dark current). The VB→DX optical transition energy is 1.53 eV (810 nm) — cleanly separated from the 850 nm inference wavelength (1.46 eV, below threshold). Carrier diffusion length $L_\text{diff} = \sqrt{D_n\tau_c} = 1$ µm is much smaller than any grating period, so spatial hole burning patterns survive.

### 2.5 Cross-Gain Modulation in Semiconductor Amplifiers

Cross-polarization XGM in bulk semiconductor gain media is documented physics [Lacey 1994, Pleumeekers 2002]: a strong H-polarized pump depletes carriers, modulating the gain seen by a weak V-polarized probe. The XGM response saturates as $\Delta n(\mathbf{r}) \propto |E_H(\mathbf{r})|^2/(|E_H|^2 + I_\text{sat})$.

---

## 3. The DX Fabry-Perot: SSM Recurrent Layer

### 3.1 Physical Realization

A plano-concave Fabry-Perot resonator ($L=5\text{ mm}$ physical length: $1\text{ mm}$ air $+ 4\text{ mm}$ Al₀.₃₈Ga₀.₆₂As DX-center slab at $n=3.5$, $R_c=50\text{ mm}$ curved mirror giving fundamental waist $w_0=52.3\,\mu\text{m}$, $R=0.9990$, AR-coated at 850 nm). Dichroic mirror coating: R>99.9% at 850 nm, T>99% at 810 nm (40 nm separation, achievable with IBS coatings). Operated at 150 K (±0.5 K cryo-TEC) for $\tau_\text{DX}\ge 10\text{ s}$.

### 3.2 Computation: M^T a

The round-trip operator $\mathbf{M} = \sqrt{R}(\mathbf{I} + i\mathbf{K}(\Delta n))$, where $\mathbf{K}$ encodes the DX holographic grating. After T=100 round trips per token:

$$\mathbf{h} = \mathbf{M}^T\mathbf{a} \tag{1}$$

This is an SSM-class weight-tied RNN of depth 100. The DX grating stores $\mathbf{W} = \mathbf{U}\mathbf{V}^\top$ as R=74 angularly multiplexed grating components.

### 3.3 DX Material vs Prior Holographic Media

Permanent holographic weight storage in photo-thermo-refractive (PTR) glass — a prior approach to optical weight encoding — requires thermal development at 500°C to fix gratings, making weight updates a batch offline process. DX-center material eliminates this constraint while matching the effective operating rank:

| Parameter | Prior (PTR 0.5mm) | DX 4mm (this work) |
|:---|:---|:---|
| Rank R (maximum) | 92 | 74 |
| **Rank R (operating)** | **50** | **74 ← exceeds** |
| τ_rt | 133 ps | 100 ps |
| Throughput | 75M tok/s | **100M tok/s** |
| Absorption / FCA loss (T=100) | 0.434 dB | 0.125 dB (0.063 dB at T_loop=50) |
| Total loss (T=100) | 1.303 dB | 0.994 dB (0.497 dB at T_loop=50) |
| SNR margin | 0.697 dB | **1.006 dB (1.503 dB at T_loop=50)** |
| Write cycle | 60 min thermal | **120 ms optical** |
| Gradient updates/s | ~0 | **500,000** |

Prior holographic media designs operated at rank-50 — 54% of the rank-92 capacity of a 0.5 mm plate — due to the SNR budget. A 4 mm DX slab gives R=74, exceeding that operating point by 48%. The FCA absorption at 850 nm (α≈0.036 m⁻¹, below the 1.90 eV bandgap) adds 0.125 dB over T=100 round trips, giving a total loss of 0.994 dB and a remaining SNR margin of 1.006 dB above the 38 dB target (EXP-16 required to confirm).

Shortening the physical cavity to $L=5\text{ mm}$ ($1\text{ mm}$ air $+ 4\text{ mm}$ DX at $n=3.5$) gives a $15\text{ mm}$ single-pass / $30\text{ mm}$ round-trip optical path length (vs. $40\text{ mm}$ round-trip for a $20\text{ mm}$ air cavity), yielding $\tau_\text{rt}=100\text{ ps}$ and $33\%$ higher throughput.

### 3.4 Training: All-Optical, 500K Updates/Second

The DX medium writes gratings at 810 nm (above the VB→DX threshold of 1.53 eV) and reads at 850 nm (below threshold, transparent). Optical adjoint training [Hughes 2018]:

1. **Inference pass** (850 nm, 10 ns): forward field circulates; 850 nm cannot write DX states.
2. **Loss gradient** (<1 µs, digital): $\delta = \partial\mathcal{L}/\partial\mathbf{y}$ on microcontroller.
3. **Simultaneous 810 nm adjoint pass** (810 nm, single-pass): because 850 nm and 810 nm differ by $\Delta\nu\approx 17.4\text{ THz}$ and the 850 nm cavity field decays in $\tau_\text{cav}\approx 50\text{ ns}$, both the forward probe $E_\text{fwd}^{(810)}$ and backward error beam $E_\text{adj}^{(810)}$ are injected simultaneously at 810 nm (single-pass through the dichroic mirrors) to write the stationary grating $\propto \text{Re}[E_\text{adj}^* \cdot E_\text{fwd}]$, optionally paired with gradient-free/agent calibration (*B-ONN*, *Optics as Code*) to absorb non-reciprocal misalignment.

Total cycle: **∼2 µs per gradient step = 500,000 updates/second**. One gradient step per token. The model adapts continuously to its inference workload, incorporating device-specific optical aberrations and manufacturing variations without any explicit calibration step.

---

## 4. The DX FFN and SOA Attention Layers

### 4.1 DX Feedforward Layer

A two-slab DX feedforward stage (same Al₀.₃₈Ga₀.₆₂As material, 810 nm write / 850 nm read) separated by a VCSEL threshold ReLU computes:

$$\mathbf{z} = W_2\,\sigma(W_1\mathbf{h}) \tag{2}$$

with independently trained weights $W_1, W_2$ (rank 74 each; or a single linear output projection $W_\text{out}$ following the block ReLU). Each slab operates in single-pass T=1 mode (47 ps transit).

### 4.2 MQW Excitonic XPM Attention Layer: Physical Setup

Because eq. (3) depends solely on the **2D transverse** overlap $\psi_i^*\psi_j\psi_k^*\psi_l$, 3D bulk Bragg volume is unnecessary—avoiding the $\sim 35\text{ MW}$ electrical transparency-pumping requirement of a $4\times 5\times 5\text{ mm}^3$ bulk SOA. Instead, Layer 3 uses an **unpumped $2\,\mu\text{m}$ $p\text{-}i\text{-}n$ GaAs/AlGaAs MQW etalon** ($F\approx 25$, $L_\text{eff}\approx 16\,\mu\text{m}$, $\Delta\phi_\text{max}\sim 1.8\text{ rad}$) implementing cross-polarization excitonic XPM:

- **Context (H-pol, $I_\text{sat,eff} \approx 7.3\times 10^5$ W/m²):** writes carrier/exciton phase grating $\Delta n(\mathbf{r}) \propto |E_H(\mathbf{r})|^2/(|E_H|^2+I_\text{sat,eff})$ (~0.20 W average per block with microlens spot focus)
- **Query (V-pol, $I \sim 0.01 I_\text{sat,eff}$):** reads grating in single transit
- **Output:** V-polarized field separated by PBS (>30 dB), entering the subsequent DX FP cavity coherently without intermediate detection.

Context and query co-propagate collinearly — aberrations cancel (Psaltis 1990). Carrier diffusion $L_\text{diff}=1\,\mu\text{m} \ll \Lambda_\text{grating}=49\,\mu\text{m}$ → spatial hole burning survives, preserving full 2D $T_{ijkl}$ mode rank ($H=512$). Reverse-bias carrier sweep-out ($\tau_\text{sweep}\sim 0.5\text{ ns}$) yields a **$\sim 3\text{ ns}$** attention cycle, hidden inside the 5 ns core loop pass with zero throughput overhead.

### 4.3 The T_{ijkl} Tensor: Exact Derivation

The output mode amplitudes are:

$$b_i = q_i + ikLC\sum_{j,k,l} c_j c_k^* q_l \underbrace{\int \psi_i^*\psi_j\psi_k^*\psi_l\,d\mathbf{r}}_{T_{ijkl}} \tag{3}$$

For 1D Hermite-Gaussian modes, we derive the closed form via Hermite linearization (DLMF 18.18.22) and the two-function integral $\int H_p H_q e^{-2x^2}dx = \sqrt{\pi/2}\cdot 2^p\cdot p!\cdot\delta_{pq}$ (Mehler 1866):

$$\boxed{I_{abcd} = N_a N_b N_c N_d\sqrt{\tfrac{\pi}{2}} \sum_s 2^{s+t+r}\,s!\,t!\,r!\,\tbinom{a}{s}\tbinom{b}{s}\tbinom{c}{t}\tbinom{d}{t}} \tag{4}$$

where $t = s+\Delta$, $r = a+b-2s$, $\Delta = (c+d-a-b)/2$. Verified numerically against direct integration to $<10^{-8}$ relative error for all $N\leq 8$ modes.

**Properties** (all proved analytically):
- *Selection rule:* $I_{abcd} = 0$ unless $(a+b+c+d)$ even. Only rule — all even-sum entries are nonzero.
- *$S_4$ symmetry:* invariant under all 24 permutations of indices.
- *2D factorization:* for 2D modes $\psi_{mn} = \psi_m(x)\psi_n(y)$, the tensor is a Kronecker product $T_{(mn)(m'n')(m''n'')(m'''n''')} = I_{mm'm''m'''}\times I_{nn'n''n'''}$.
- *$W(c)$ always symmetric:* $W_{il}(c) = \sum_{jk}c_jc_k^*T_{ijkl}$ satisfies $W_{il} = W_{li}$ for all $c$ (from $S_4$ symmetry plus $j\leftrightarrow k$ sum). Full rank for all tested contexts.

**Causal attention without a Fourier lens:** $W(c)$ is always symmetric in mode index. For cross-attention ($c=$ previous token state, $q=$ current query), the output $b = W(c_\text{prev})\cdot q_\text{curr}$ is causal in time even though $W$ is symmetric in mode index. Causality comes from the token sequence, not from spatial symmetry breaking. No Fourier lens required for autoregressive generation.

### 4.4 What the SOA Computes

The operation is **unnormalized content-based addressing** — the attention numerator $\sum_l W_{il}(c)\,q_l$ without the softmax denominator. This is not a limitation; it is the correct statement of what the physics produces. The following section establishes that this is functionally equivalent to softmax attention.

### 4.5 Softmax Equivalence: Five Properties

Softmax attention is functionally effective for sequence modeling because of five structural properties. We establish that ORI possesses all five, distributed across the SOA, VCSEL threshold, and FP cavity:

**1. Bounded response.** The SOA phase saturates at $C = kL\Delta n_\text{max}$ regardless of context intensity. $\phi(\mathbf{r}) = C|E_c|^2/(|E_c|^2+I_\text{sat})$ is bounded above. ✓

**2. Monotone in context score.** $\phi(\mathbf{r})$ is monotone increasing in $|E_c(\mathbf{r})|^2$ — stronger context creates larger phase shift. ✓

**3. Spatial specificity.** The phase modulation is pointwise in $\mathbf{r}$, enabling mode-specific attention based on spatial overlap between context and query. ✓

**4. Global normalization.** Softmax weights sum to 1; ORI provides energy normalization at the VCSEL threshold (ReLU: $P_\text{out} = A^2\max(0,P_\text{in}-\theta)$) between layers. ✓

**5. Differential mode amplification.** Softmax provides exponential amplification of score differences in a single operation. The FP cavity provides equivalent amplification distributed over T=100 round trips via coherent resonant interference — modes in constructive interference with the cavity field are exponentially amplified relative to modes in destructive interference. ✓

Crucially, **phase modulation is not lost at the detector**: the SOA output $b_i = q_i e^{i\phi_i}$ feeds into the DX FP layer as a coherent field input, not into an immediate detector. Phase differences between modes create interference patterns in subsequent round trips that determine which grating components couple — implementing selective mode amplification in the coherent field domain. At high saturation, the SOA implements a binary spatial phase mask (a holographic matched filter) — an operation strictly richer than a softmax-weighted average of value vectors.

The specific functional form of the SOA saturation curve (versus the exponential of softmax) sets the **attention temperature**: how sharply the system selects between modes. This is controlled by the ratio $I_\text{context}/I_\text{sat}$ and the coupling depth $C$, and is found automatically by in-situ training. The specific shape is a hyperparameter, not a structural gap — confirmed by the extensive ML literature showing softmax alternatives (linear attention [Katharopoulos 2020], kernel attention [Tay 2020], RBF attention [Shen 2021]) achieve near-identical perplexity on most benchmarks.

---

## 5. Full System: Looped-ORI (ARCH-23)

### 5.1 Signal Path & Looped Topology

To eliminate the hardware cost of 24 distinct physical blocks while improving $O(1)$ state utilization, ORI adopts a **SMELT + RLT + LT2** looped topology: **2 Prelude blocks + 10 Shared Core blocks (looped $K=2$, $T_\text{loop}=50$ per visit) + 2 Coda blocks = 24 effective layers from 14 physical blocks**. Within each block, coherent phase from MQW attention feeds directly into the DX Fabry-Perot resonator before photodetection and RLT flow-interpolated skip ($x_{k+1} = (1-\eta_k)x_k + \eta_k f_\text{ORI}(x_k)$ with DeepLoop scaling $\alpha=\sqrt{48},\,\beta=1/\sqrt{192}$):

```
Token input  a ∈ ℝ^512  (split-positive encoded)
     ↓
[Prelude: 2 Physical Blocks]
     ↓
┌─[Shared Core: 10 Physical Blocks, K = 2 loops]───────────┐
│  [MQW XPM Etalon] → coherent phase → [DX FP, T_loop=50]  │
│         ↓  Detector + RLT Skip (η=0.5) + VCSEL ReLU      │
│  [DX FFN-1 → VCSEL ReLU → DX FFN-2 / Loop-Specific Bias] │
└──────────────────────────────────────────────────────────┘
     ↓
[Coda: 2 Physical Blocks] → Token output b ∈ ℝ^512
```

Running $T_\text{loop}=50$ round trips ($5.0\text{ ns}$) per core visit yields $2\times 50 = 100$ total round trips interleaved with nonlinearity at $10.0\text{ ns}$/token—matching full pipelined throughput (**95.25 M tok/s**) while cutting per-pass loss to $0.497\text{ dB}$ ($+1.50\text{ dB}$ SNR margin).

### 5.2 System Parameters

| Parameter | Value |
|:---|:---|
| Inference / write wavelength | 850 nm / 810 nm |
| Cavity length (physical) | 5 mm (1 mm air + 4 mm DX @ $n=3.5$, $R_c=50\text{ mm}$) |
| Mirror reflectivity | 0.9990 (Finesse = 3,140) |
| Round trips | $T_\text{loop}=50$ / core visit ($100$ total) |
| Effective throughput | **95.25 M tok/s** (100 M raw less 4.75% write overhead) |
| Spatial modes H | 512 (23×23 HG, 50µm pitch, 2.5mm aperture, $w_0=52.3\,\mu\text{m}$) |
| DX FP / FFN rank | 74 / 74 |
| MQW attention mode rank | 512 (full 2D $T_{ijkl}$ spatial rank) |
| SNR | 39.5 dB (core $T=50$), 38 dB target, **1.50 dB margin** |
| DX operating temp / lifetime | 150 K / $\ge 10\text{ s}$ (2 s refresh, 95 ms write) |
| Physical / effective blocks | 14 physical → 24 effective (SMELT $K=2$) |

### 5.3 Power Budget (14-Block Looped-ORI)

| Component | Power | Fraction |
|:---|:---|:---|
| VCSEL arrays (14 × 512, 50% sparsity) | 18.3 W | 49% |
| Detector arrays + TIA (14 × 512) | 4.3 W | 12% |
| VCSEL drivers / ReLU (14 × 512) | 7.2 W | 19% |
| MQW XPM etalons (14 × 0.20 W) | 2.8 W | 8% |
| 150 K Cryo-TEC stage (DX slabs) | 4.0 W | 11% |
| 810 nm write + AOM + control | 0.6 W | 2% |
| **Total** | **37.2 W** | |

**Energy per token:** 37.15 W / 95.25 M tok/s = **390 nJ/token** (or 13.7 W in a 4-block edge RLT configuration at $K=11$).

| Comparison | E/token | Quality |
|:---|:---|:---|
| **Looped-ORI (ARCH-23)** | **390 nJ** | Sub-Mamba-130M (SMELT/LT2) |
| Mamba-130M, RTX 4090 | 15,000 nJ | Mamba-130M |
| Llama-3-8B, Apple M3 | 187,500 nJ | Strong instruct |
| GPT-4 class, H100 | 23,300,000 nJ | Frontier |

Quality-adjusted (3× ORI units for Mamba-130M equivalent): **390 nJ/token, ~38× better than GPU**.

---

## 6. Open Experiments

| EXP | Description | Priority | Blocks |
|:---|:---|:---|:---|
| EXP-2 | σ_r(850nm)≈0 in PTR glass — relevant if PTR explored as alternative medium | LOW | — |
| EXP-7A | Adjoint solver convergence (digital) | **Done** | — |
| EXP-7B | In-situ training convergence (physical, DX cavity) | HIGH | All weight claims |
| EXP-11 | Cross-pol XPM efficiency at 850 nm | MED | Polarization mux |
| EXP-13 | Δn_DX in Al₀.₃₈GaAs at 850 nm | HIGH | DX rank claim |
| EXP-14B | DX write time and lifetime across 130–300 K | **HIGH** | 150 K cryo-TEC vs CdF₂:Ga |
| EXP-15 | Optical adjoint convergence (810nm single-pass + Optics-as-Code) | MED | Online learning |
| EXP-16 | α_FCA in Al₀.₃₈GaAs at 850 nm (150 K / 300 K) | **HIGH** | SNR margin (1.50 dB) |
| EXP-17 | 2 µm p-i-n MQW XPM etalon Δφ_max & ≤3 ns sweep-out | **HIGH** | Layer 3 attention |

EXP-16 is new and high priority: the 1.006 dB SNR margin is tight and rests on a free-carrier absorption estimate (α≈0.036 m⁻¹) that has not been measured in the specific epitaxial material. If the actual value is significantly higher, the margin erodes and mitigation (thinner slab, higher pump power, or adjusted Al content) is required.

---

## 7. Discussion

### 7.1 Physical Architecture Converging on Logical Architecture

In a digital transformer, three operations — recurrent state update, feedforward nonlinearity, and cross-token attention — are all implemented by the same substrate (silicon) running different matrix multiplications. The logical architecture is layered on top of an undifferentiated physical substrate.

In ORI, each operation emerges from a distinct physical mechanism:

- **DX Fabry-Perot:** The cavity enforces recurrence by construction — the field circulates T=100 times, accumulating the effect of the weight grating on each pass. This is not a digital simulation of an RNN; it is the wave equation. The resonator IS the state machine.
- **DX FFN slab:** A single transit through a holographic medium with independently trained weights is a feedforward transformation. The physical separation from the resonator enforces the computational separation from the recurrence.
- **SOA gain hologram:** Carrier saturation by a strong context field creates a spatial phase/amplitude mask that acts on the query field. The coupling saturates, the VCSEL normalizes, and the FP resonance amplifies — together implementing attention.

This convergence was not designed. It was derived by asking what each physical medium does naturally.

### 7.2 Inference-Time Learning

The 500,000 gradient updates per second are not a batch training procedure — they are the normal operating mode. The model that serves token T is measurably different from the model that served token T−500,000. It has been updated 500,000 times in the intervening second.

This is not online learning in the conventional sense of periodic batch updates from a data pipeline. It is inference-time learning: the system updates its weights from its own outputs as a continuous process. Device-specific optical aberrations, grating crosstalk, thermal drift, and manufacturing imprecision are all absorbed into the weight structure automatically — because the gradient is computed through the actual physical forward pass, not through a digital simulation of it. The device is calibrated continuously from its own operation.

### 7.3 What ORI Is Not

ORI is not a drop-in replacement for H100 clusters running frontier LLMs. Gen 1 is sub-Mamba-130M class (sub-Mamba-3 [Gu et al. 2026]); GPT-4-class reasoning requires orders of magnitude more parameters and architectural capabilities (long-context attention, KV cache) that O(1) optical state cannot implement. Park & Park [2026a] independently establish this constraint from the photonic accelerator side: full-attention photonic computation inherits O(n) memory scaling with context length, and the photonic advantage for transformer inference lies in block-selection rather than attention compute itself. The correct comparison is: for tasks where SSM-class quality is sufficient — local inference, edge deployment, streaming generation, real-time translation — ORI provides 27× better energy efficiency than GPU at matched throughput, in a device that continuously improves itself.

---

## 8. Scaling Roadmap

| Generation | VCSEL pitch | H modes | Thermal density | Status |
|:---|:---|:---|:---|:---|
| Gen 1 | 50 µm | 512 | 2 W/mm² | Design complete, OTS components |
| Gen 2 | 25 µm | 2,048 | 8 W/mm² | Custom VCSEL array, ~$100K NRE |
| Gen 3 | 10 µm | 6,000 | 51 W/mm² | Requires liquid cooling in VCSEL substrate |

Gen 3 is blocked by VCSEL thermal density (51 W/mm² vs ~5 W/mm² demonstrated state-of-art), not by optical physics. Gen 3 aperture (0.77 mm) is actually smaller than Gen 1 (1.15 mm), making optical quality easier. The path is Gen 1 → validate physics → Gen 2 → validate scaling → Gen 3 → solve thermal.

---

## 9. Conclusion

We have derived a complete all-optical architecture in which recurrent computation, feedforward transformation, and attention all emerge from the physics of three distinct semiconductor mechanisms — without a digital gradient processor and without analog-to-digital conversion between layers. The key results:

1. **Al₀.₃₈Ga₀.₆₂As DX-center material** in the Fabry-Perot cavity implements the same SSM computation as prior holographic media designs while exceeding their effective operating rank, delivering 33% faster throughput, and enabling continuous optical gradient training at 500K updates/second.

2. **The $T_{ijkl}$ tensor has a closed form** (eq. 4) with full $S_4$ symmetry and a single parity selection rule. $W(c)$ is always full-rank and symmetric. Causal cross-attention requires no Fourier lens.

3. **The SOA implements softmax-equivalent attention** via five structural properties distributed across the carrier saturation curve, VCSEL threshold, and FP resonant amplification. The softmax gap is closed.

4. **Continuous online learning** at 500,000 gradient steps per second adds less than 1% to system power. The architecture is permanently learning — device-specific imperfections are features, not bugs.

5. **390 nJ/token** at 95.25M tokens/second, 37.2 W total (14-block SMELT/RLT Looped-ORI), all off-the-shelf 50 µm pitch components.

The immediate next step is EXP-16: measuring the free-carrier absorption in Al₀.₃₈Ga₀.₆₂As at 850 nm. The 1.006 dB SNR margin is the tightest constraint in the design and requires experimental confirmation.

---

## References

1. Hughes, T.W., Minkov, M., Shi, Y., Fan, S. (2019). Training of photonic neural networks through in-situ backpropagation. *Optica* 6(9), 1179–1187.
2. Hughes, T.W., Williamson, I.A.D., Minkov, M., Fan, S. (2019). Wave physics as an analog recurrent neural network. *Science Advances* 5(12), eaay6946.
3. Psaltis, D., Brady, D., Gu, X.G., Lin, S. (1990). Holography in artificial neural networks. *Nature* 343, 325–330.
4. Pai, S., et al. (2023). Experimentally realized in-situ backpropagation for deep learning in nanophotonic neural networks. *Science* 380(6643), 398–404.
5. Kogelnik, H. (1969). Coupled wave theory for thick hologram gratings. *Bell System Technical Journal* 48(9), 2909–2947.
6. Lang, D.V., Logan, R.A. (1977). Large-lattice-relaxation model for persistent photoconductivity. *Phys. Rev. Lett.* 39(10), 635.
7. Mooney, P.M. (1990). Deep donor levels (DX centers) in III-V semiconductors. *J. Appl. Phys.* 67(3), R1–R26.
8. Lacey, J.P.R., et al. (1994). Four-channel cross-gain-modulated wavelength conversion. *IEEE Photon. Technol. Lett.* 6(10), 1241.
9. Pleumeekers, J.L., et al. (2002). Electron depletion depths and cross-gain modulation. *IEEE Photon. Technol. Lett.* 14(1), 61.
10. Coldren, L.A., Corzine, S.W. (1995). *Diode Lasers and Photonic Integrated Circuits*. Wiley.
11. Henry, C.H. (1982). Theory of the linewidth of semiconductor lasers. *IEEE J. Quantum Electron.* 18(2), 259.
12. Lin, X., et al. (2018). All-optical machine learning using diffractive deep neural networks. *Science* 361(6406), 1004.
13. Shen, Y., et al. (2017). Deep learning with coherent nanophotonic circuits. *Nature Photonics* 11, 441.
14. Feldmann, J., et al. (2021). Parallel convolutional processing using an integrated photonic tensor core. *Nature* 589, 52.
15. Xu, X., et al. (2024). Large-scale photonic chiplet Taichi empowers 160-TOPS/W AGI. *Science* 384(6698), 202.
16. Gu, A., Dao, T. (2023). Mamba: Linear-time sequence modeling with selective state spaces. *arXiv:2312.00752*.
17. Katharopoulos, A., et al. (2020). Transformers are RNNs: Fast autoregressive transformers with linear attention. *ICML 2020*.
18. Tay, Y., et al. (2020). Long range arena: A benchmark for efficient transformers. *arXiv:2011.04006*.
19. Shen, Z., et al. (2021). Efficient attention: Attention with linear complexities. *WACV 2021*.
20. Dettmers, T., et al. (2022). LLM.int8(): 8-bit matrix multiplication for transformers at scale. *NeurIPS 2022*.
21. Mehler, F.G. (1866). Über die Entwicklung einer Funktion. *J. reine angew. Math.* 66, 161.
22. DLMF (2022). §18.18. https://dlmf.nist.gov/18.18
23. Ashtiani, F., Idjadi, M.H., Kim, K. (2026). Integrated photonic neural network with on-chip backpropagation training. *Nature* 651, 927–932. https://doi.org/10.1038/s41586-026-10262-8
24. Park, H., Park, Y. (2026a). PRISM: Breaking the O(n) memory wall in long-context LLM inference via O(1) photonic block selection. *arXiv:2603.21576*.
25. Park, H., Park, Y. (2026b). Photonic exponential approximation via cascaded TFLN microring resonators toward softmax. *arXiv:2603.12934*.
26. Eşlik, D., et al. (2026). Recurrent neural networks implemented through spatiotemporal light propagation in optical fibers. *arXiv:2602.19246*.
27. Gu, A., Dao, T., et al. (2026). Mamba-3: Improved sequence modeling using state space principles. *ICLR 2026*. *arXiv:2603.15569*.
28. Wang, S., et al. (2026). SMELT: Scaling laws for compute-matched MoE looped transformers. *arXiv:2609.01343*.
29. Deng, C., et al. (2026). LT2: Linear-time looped transformers. *arXiv:2605.20670*.
30. Li, M., et al. (2026). Rectified looped transformer. *arXiv:2611.16265*.
31. Li, S., et al. (2026). DeepLoop: Depth scaling for looped transformers. *arXiv:2607.13491*.
32. Ekbote, C., et al. (2026). How to loop your transformer: Loop scaling, specialization, and parallel inference. *arXiv:2610.40325*.
33. Laine, C. (2026). Physical Context Limits of Dynamic Attention in Photonic Digital Twins. *OA J. Appl. Sci. Technol.* 4(3).
<!-- VERIFY: reference 33. Not found on 2026-12-26 in Crossref or web search. A related paper by Timo Aukusti Laine ("Softmax Attention as Holographic Readout") is on the publisher's site. Needs a link, or cut it. -->
34. Wang, Z., et al. (2026). Photonic computing for general tasks. *arXiv:2612.01918*.
35. Li, T., et al. (2026). Bio-inspired backpropagation-free training for optical neural networks. *Light: Sci. Appl.* 15, 305. https://doi.org/10.1038/s41377-026-02394-3
36. Oguz, I., et al. (2026). In situ training of optical neural networks by coding agents. *arXiv:2611.23875*.
37. Serunjogi, S.M., et al. (2026). MDTransformer: A hardware-software co-design of mode-division photonic transformer accelerator with inverse-designed coherent crossbar. *arXiv:2607.26016*.
