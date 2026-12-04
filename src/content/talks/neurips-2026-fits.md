:::intuition Do All Neurons Need to Work the Same Way?
Eyebrow: A personal intuition
Subtitle: From neuronal diversity to interpretable temporal computation

One thing that struck me while studying spiking neural networks (SNNs) was how similarly neurons within a layer were parameterized. Although neurons within a layer learn different synaptic weights, the parameters governing their intrinsic dynamics are often shared. What if we introduced diversity not only in the connections between neurons, but also in how individual neurons process information over time?

To explore this idea, I wanted to first understand how a neuron responds to its input. This brought me back to what I had learned in Signals and Systems. By applying the Laplace transform to the differential equations governing a neuron's subthreshold dynamics (its behavior before spike generation), we can examine its response from two perspectives: magnitude and phase. The former tells us how strongly the neuron responds to different frequency components, while the latter provides insight into the timing of those responses.

What if each neuron could learn ==which frequencies to respond to== and ==when those responses should contribute== to its membrane voltage?

This was the starting point for FiTS. We explore interpretable neuronal diversity through two complementary mechanisms: Frequency Selectivity (FS) and Temporal Shaping (TS).
:::

# Background — From Perceptrons to Spiking Neurons

:::lead
A conventional perceptron computes a weighted sum of its inputs and applies an activation function. A biological neuron works differently: ions move through various channels in its cell membrane, changing the membrane voltage over time. These temporal dynamics determine when the neuron generates an action potential to communicate with other neurons.

Spiking Neural Networks (SNNs) capture some of this time-dependent behavior through simplified mathematical models. One of the most common is the Leaky Integrate-and-Fire (LIF) neuron. Its membrane voltage integrates incoming current while gradually leaking over time. When the voltage reaches a threshold, the neuron generates a spike, and the voltage is then reset.

![A conceptual illustration of standard LIF dynamics: the input current $I$ flows in, and the leak $-\mu V$ pulls the membrane voltage $V$ back.](/talks/fits/membrane-lif.webp)
:::

Without spike generation and reset, the membrane voltage follows a simple differential equation:

$$
\frac{dV(t)}{dt}=-\mu V(t)+I(t),\qquad \mu=\frac{1}{\tau_m}.
$$

Here, $V(t)$ is the membrane voltage, $I(t)$ is the input current, and $\tau_m$ is the membrane time constant, which determines how long the influence of past inputs persists.

A spiking neuron thus processes information not only through its synaptic weights but also through its own intrinsic dynamics. Even with the same input, neurons with different dynamical parameters can produce different responses.

How do these parameters ==shape a neuron's response==?

## A little signal processing: magnitude, phase, and group delay

A Fourier transform lets us view a time-varying signal as a combination of different frequency components. A Laplace transform allows us to express linear differential equations like the one above through a transfer function and study how the system responds to each frequency component.

For a stable linear system, its frequency response can be written as

$$
H(j\Omega)=|H(j\Omega)|\,e^{j\phi(\Omega)}.
$$

:::signal-views-demo
Magnitude: $|H(j\Omega)|$ | How strongly does the system respond to each frequency component?
Phase: $\phi(\Omega)$ | How does the phase of each frequency component change?
Group delay: $\tau_g(\Omega)=-d\phi(\Omega)/d\Omega$ | How much is the envelope of a narrowband signal around a given frequency shifted in time?
Note: Idealized signals that show how the three notions differ, not a neuron's actual response.
:::

For a spiking neuron, both response strength and timing matter. When frequency components contribute to the membrane voltage can change when—or whether—the voltage crosses its spiking threshold.

These are the two perspectives behind FiTS: magnitude response motivates Frequency Selectivity (FS), while phase response and group delay motivate Temporal Shaping (TS).

# Motivation — Beyond Low-Pass Filtering: Learning from Biological Neurons

Applying the Laplace transform to the subthreshold dynamics of a standard LIF neuron gives the following frequency response:

$$
H_{\mathrm{LIF}}(j\Omega)=\frac{1}{\mu+j\Omega},
\qquad
|H_{\mathrm{LIF}}(j\Omega)|=\frac{1}{\sqrt{\mu^2+\Omega^2}}.
$$

Regardless of the membrane time constant, the magnitude response decreases with increasing frequency and always peaks at 0 Hz. In other words, even if we assign different time constants to individual neurons, their subthreshold dynamics remain low-pass.

:::lead
Could we make neurons exhibit a wider range of frequency responses? Biological neurons offer an interesting clue: through various ion channels and adaptation mechanisms, they exhibit much richer temporal dynamics. Some neurons exhibit intrinsic resonance, responding more strongly to inputs at particular nonzero frequencies.

Inspired by these biological mechanisms, we consider an adaptive LIF model that incorporates a voltage-dependent adaptation current:

$$
\begin{aligned}
\frac{dV(t)}{dt}&=-\mu V(t)+I(t)-\eta\,a(t),\\[6pt]
\frac{da(t)}{dt}&=-\rho\,a(t)+\gamma V(t),\qquad \rho=\frac{1}{\tau_a}.
\end{aligned}
$$

Here, $a(t)$ is the adaptation current, $\tau_a$ is the adaptation time constant, and $\gamma$ and $\eta$ govern the interaction between the membrane voltage and the adaptation current.

![A conceptual illustration of adaptive LIF dynamics: the membrane voltage drives an adaptation current $a$, which feeds back on the voltage as $-\eta a$.](/talks/fits/membrane-adaptive-lif.webp)
:::

The membrane voltage drives the adaptation current, which in turn provides negative feedback to the membrane voltage. Under appropriate parameter settings, this interaction can shift the peak of the magnitude response away from 0 Hz, enabling frequency-selective behavior.

:::lif-contrast-demo
Title: Beyond parameter diversity
Heading: From low-pass to frequency-selective responses
Note: Continuous-time subthreshold magnitude responses, each normalized to its own maximum, without spikes or resets. Left: $\tau_m\in\{5,10,20,40\}\,\mathrm{ms}$. Right: $\mu=2\pi\cdot 4\,\mathrm{s}^{-1}$ and $\rho=2\pi\cdot 3\,\mathrm{s}^{-1}$, with the adaptation strength $\eta\gamma$ for each preferred frequency computed from the closed-form inverse in FiTS (Theorem 1). A theoretical illustration, not learned values.
:::

This brings us back to our original question about neuronal diversity.

Rather than learning adaptation parameters and interpreting the resulting response afterward, ==could each neuron directly learn its preferred frequency?==

This is the motivation behind Frequency Selectivity (FS).

# Method — Frequency Selectivity and Temporal Shaping

:::steps
Frequency Selectivity (FS) | **Which frequency?** Make the target frequency—the peak of a neuron's subthreshold magnitude response—an explicit, learnable variable.
Temporal Shaping (TS) | **When does it contribute?** Modulate the timing of frequency components in the membrane voltage through group-delay shaping.
:::

## Frequency Selectivity (FS)

For the adaptive LIF model, let $\kappa=\eta\gamma$. Its subthreshold frequency response becomes

$$
H(j\Omega)=\frac{\rho+j\Omega}{(\mu\rho+\kappa-\Omega^2)+j(\mu+\rho)\Omega}.
$$

Under the conditions derived in the paper, this response has a **unique nonzero global maximum** at a target frequency $\Omega^\star$. The key step in FiTS is to **invert** that relationship: instead of learning $\kappa$ and discovering the resulting peak afterward, we specify $\Omega^\star$ and calculate the $\kappa^\star$ that produces it.

$$
\boxed{\Omega^\star\;\text{(learnable)}\ \longrightarrow\ \kappa^\star\ \longrightarrow\ H(j\Omega)}
$$

Now each neuron can learn *where* it responds most strongly. Its initialization, optimization, and interpretation can all be expressed in the same frequency coordinate, rather than through an indirect adaptation parameter.

:::details The closed-form inverse (Theorem 1)
For a desired $\Omega^\star>0$, the continuous-time analysis gives a unique adaptation strength that places the magnitude-response peak at that frequency:

$$
\kappa^\star=\rho(\rho+\mu)\left[\sqrt{1+\frac{\left(1+(\Omega^\star/\rho)^2\right)^2}{(1+\mu/\rho)^2}}-1\right].
$$
:::

:::fits-frequency-demo
Title: From a fixed low-pass peak to a learnable target frequency
Description: Move the target-frequency slider to compare the normalized subthreshold magnitude responses of standard LIF and FS.
Note: Each curve is normalized by its own peak. This illustration shows continuous-time subthreshold responses without spikes or resets; it is not a learned result or empirical measurement. $\mu=2\pi\cdot 4\,\mathrm{s}^{-1}$ and $\rho=2\pi\cdot 3\,\mathrm{s}^{-1}$ are fixed demonstration values, $\kappa^\star$ comes from the inverse in Theorem 1, and the 2–25 Hz range is illustrative.
:::

## Temporal Shaping (TS)

Choosing a frequency is only part of the problem. As noted in the Background, it also matters **when** a response arrives, not only how strong it is.

Once the FS parameters are set, their associated phase and group-delay responses are determined too. To give a neuron more control over its timing, TS combines an **all-pass filter cascade** with **$\lambda$-mixing**.

An individual all-pass stage changes phase while preserving magnitude:

$$
A_m(z)=\frac{z^{-1}-\beta_m}{1-\beta_m z^{-1}},\qquad |\beta_m|<1.
$$

The $\lambda$-mixing operation then blends outputs from the cascade:

$$
\widetilde V_m[k+1]=(1-\lambda_m)\widetilde V_{m-1}[k+1]+\lambda_m V_m[k+1].
$$

![The TS module: a cascade of all-pass stages with $\lambda$-mixing of intermediate outputs.](/publications/fits-figure1-ts-module.webp "wide")

A cascade of stable first-order all-pass stages contributes positive group delay. With $\lambda$-mixing, however, **both positive and negative group-delay shifts relative to the FS-only response** become possible.

> Two technical notes. Although each all-pass stage preserves magnitude, the subsequent mixing operation can also modify the magnitude response. And a negative group-delay shift does not imply noncausal access to future inputs.

FS and TS thus give each neuron complementary controls over **frequency preference and temporal response**, without adding recurrence or delays at the *network level*.

# What We Found

We evaluated FiTS on auditory benchmarks, using simple feedforward SNNs without network-level recurrence or delays. FiTS consistently outperformed the plain LIF baseline in these experiments and remained competitive with stronger temporal SNN baselines.

:::stats
+13.57 pp | SHD vs. plain LIF | 81.74% → 95.31%
+9.06 pp | SSC vs. plain LIF | 69.17% → 78.23%
+14.46 pp | GSC vs. plain LIF | 80.02% → 94.48%
:::

Beyond accuracy, I find the learned representations particularly interesting. We can inspect each neuron's **target frequency** and **group-delay shifts**, giving us a more interpretable view of how the network organizes frequency and timing.

# At NeurIPS 2026

FiTS has been accepted to **NeurIPS 2026 as a Spotlight paper**. I'll be presenting it in Sydney this December, and I'd love to discuss what biological neuron dynamics might teach us about designing more interpretable temporal computation.

:::event
Date: Dec 10, 2026
Title: NeurIPS 2026 · Poster Session 6
Detail: Spotlight paper, presented at the poster session
Time: Thu 17:00, Sydney time (AEDT, UTC+11)
Place: Hall 1-4, Sydney, Australia
Calendar: /talks/fits/neurips-2026-fits-poster.ics
:::

## What I'd like to discuss

We often begin by asking **how neurons should be connected**. Working on FiTS also made me interested in a different question: **what should each neuron learn to compute over time?** I'd love to hear other perspectives on that at the poster session.
