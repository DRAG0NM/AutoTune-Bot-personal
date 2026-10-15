#include <assert.h>
#include <stdint.h>
#include <stdio.h>
#include "../Hardware/MPU6050.h"
static unsigned ackIndex, nackAt, reads, stops;
static uint8_t fill;
void MyI2C_Init(void) { }
void MyI2C_Start(void) { }
void MyI2C_Stop(void) { ++stops; }
void MyI2C_SendByte(uint8_t byte) { (void)byte; }
void MyI2C_SendAck(uint8_t ack) { (void)ack; }
uint8_t MyI2C_ReceiveAck(void) { return ++ackIndex == nackAt; }
uint8_t MyI2C_ReceiveByte(void) { ++reads; return fill; }
int main(void)
{
    int16_t ax, ay, az, gx, gy, gz;
    unsigned i;
    for (i = 1; i <= 3; ++i) {
        ackIndex = reads = stops = 0; nackAt = i;
        assert(!MPU6050_GetDataChecked(&ax, &ay, &az, &gx, &gy, &gz));
        assert(!reads && stops == 1);
    }
    ackIndex = reads = stops = 0; nackAt = 0; fill = 8;
    assert(MPU6050_GetDataChecked(&ax, &ay, &az, &gx, &gy, &gz));
    assert(ax == 2056 && ay == 2056 && az == 2056 && reads == 14 && stops == 1);
    ackIndex = 0; fill = 0;
    assert(!MPU6050_GetDataChecked(&ax, &ay, &az, &gx, &gy, &gz));
    ackIndex = 0; fill = 255;
    assert(!MPU6050_GetDataChecked(&ax, &ay, &az, &gx, &gy, &gz));
    puts("MPU6050 NACK, burst decode and invalid-vector tests: PASS");
}
