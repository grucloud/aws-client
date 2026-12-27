FROM public.ecr.aws/amazonlinux/amazonlinux:2023-minimal
RUN curl -fsSL "https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/latest/aws-emulator-$(uname -m).rpm" -o /tmp/emulator.rpm \
    && rpm -i /tmp/emulator.rpm && rm /tmp/emulator.rpm
USER 1000
ENV EMULATOR_BIND_ADDRESS=0.0.0.0
ENTRYPOINT ["aws-emulator"]
