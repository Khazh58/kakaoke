class NoiseGateProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{name:'threshold',defaultValue:0.012,minValue:0.001,maxValue:0.08,automationRate:'k-rate'}];
  }
  constructor(options) {
    super();
    this.envelope=0; this.open=0;
    this.attack=Math.max(0.001,options.processorOptions?.attack||0.015);
    this.release=Math.max(0.01,options.processorOptions?.release||0.18);
  }
  process(inputs,outputs,parameters) {
    const input=inputs[0], output=outputs[0];
    if(!input||!input.length||!output||!output.length)return true;
    const threshold=parameters.threshold[0];
    let sum=0,count=0;
    for(let c=0;c<input.length;c++)for(let i=0;i<input[c].length;i++){const x=input[c][i];sum+=x*x;count++}
    const rms=Math.sqrt(sum/Math.max(1,count));
    const target=rms>threshold?1:0;
    const coeff=target>this.open?Math.exp(-1/(sampleRate*this.attack)):Math.exp(-1/(sampleRate*this.release));
    for(let i=0;i<output[0].length;i++){
      this.open=target+(this.open-target)*coeff;
      for(let c=0;c<output.length;c++)output[c][i]=(input[Math.min(c,input.length-1)]?.[i]||0)*this.open;
    }
    return true;
  }
}
registerProcessor('noise-gate',NoiseGateProcessor);
